import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductStatus, ProductVisibility } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import {
  CreateProductDto,
  ListProductsQueryDto,
  ProductSortField,
  ReorderProductsDto,
  SortOrder,
  ToggleAvailabilityDto,
  UpdateProductDto,
} from './dto/admin-products.dto.js';
import {
  mapCategoryTypeToProductType,
  toProductSlug,
} from './product-slug.util.js';

@Injectable()
export class AdminProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private async writeAudit(
    tx: Prisma.TransactionClient | PrismaService,
    actor: AuthContext,
    action: string,
    entityId: string,
    metadata: Record<string, unknown>,
  ) {
    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email ?? null,
        actorRole: actor.role ?? null,
        action,
        entityType: 'HostingProduct',
        entityId,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  }

  private assertValidId(id: string) {
    if (!id || id.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      throw new BadRequestException('Invalid product identifier');
    }
  }

  private handlePrismaError(err: unknown, contextMessage: string): never {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        throw new ConflictException(
          'A product with this slug already exists. Choose a different slug.',
        );
      }
      if (err.code === 'P2003') {
        throw new ConflictException(
          'This product cannot be deleted because it is linked to existing records. Archive it instead.',
        );
      }
      if (err.code === 'P2025') {
        throw new NotFoundException('Product not found');
      }
    }
    if (
      err instanceof BadRequestException ||
      err instanceof ConflictException ||
      err instanceof NotFoundException
    ) {
      throw err;
    }
    throw new BadRequestException(contextMessage);
  }

  private computeDeletionEligibility(product: {
    status: ProductStatus;
    _count?: { serverGroupLinks?: number };
  }) {
    // When OrderItem, InvoiceItem, HostingService, or Subscription FKs are added later,
    // check those counts here as well before allowing deletion.
    if (product.status === ProductStatus.PUBLISHED) {
      return {
        eligible: false,
        reason:
          'Published products cannot be deleted directly. Unpublish or archive the product first.',
      };
    }
    return {
      eligible: true,
      serverGroupLinksCount: product._count?.serverGroupLinks ?? 0,
    };
  }

  private async resolveCategory(
    tx: Prisma.TransactionClient | PrismaService,
    categoryId: string,
    requireActive = true,
  ) {
    const category = await tx.productCategory.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new BadRequestException('Selected product category does not exist');
    }
    if (requireActive && !category.isActive) {
      throw new BadRequestException('Selected product category is inactive');
    }
    return category;
  }

  private assertPublishable(product: {
    name: string;
    description: string | null;
    tagline: string;
    category: { isActive: boolean } | null;
    trial?: boolean;
    priceMonthlyLkr?: Prisma.Decimal | number | string;
  }) {
    if (!product.name?.trim()) {
      throw new BadRequestException('Product name is required to publish');
    }
    if (!product.description?.trim() && !product.tagline?.trim()) {
      throw new BadRequestException(
        'Product description is required before publishing',
      );
    }
    if (!product.category || !product.category.isActive) {
      throw new BadRequestException(
        'An active hosting category is required before publishing',
      );
    }
    if (!product.trial && Number(product.priceMonthlyLkr ?? 0) <= 0) {
      throw new BadRequestException(
        'A monthly price greater than 0 is required before publishing (unless Trial is enabled).',
      );
    }
  }
  private async generateUniqueCopySlug(
    tx: Prisma.TransactionClient,
    baseSlug: string,
  ): Promise<string> {
    const prefix = `${baseSlug.slice(0, 68)}-copy`;
    const existing = await tx.hostingProduct.findMany({
      where: { slug: { startsWith: prefix } },
      select: { slug: true },
    });
    const taken = new Set(existing.map((r) => r.slug));
    if (!taken.has(prefix)) return prefix;
    let suffix = 2;
    while (taken.has(`${prefix}-${suffix}`)) suffix += 1;
    return `${prefix}-${suffix}`;
  }

  private async generateUniqueCopyName(
    tx: Prisma.TransactionClient,
    baseName: string,
  ): Promise<string> {
    const trimmed = baseName.replace(/\s+\(Copy(?:\s+\d+)?\)$/i, '').trim();
    const candidate = `${trimmed} (Copy)`.slice(0, 120);
    const existing = await tx.hostingProduct.findMany({
      where: { name: { startsWith: `${trimmed} (Copy` } },
      select: { name: true },
    });
    const taken = new Set(existing.map((r) => r.name));
    if (!taken.has(candidate)) return candidate;
    let suffix = 2;
    while (taken.has(`${trimmed} (Copy ${suffix})`.slice(0, 120))) {
      suffix += 1;
    }
    return `${trimmed} (Copy ${suffix})`.slice(0, 120);
  }

  async listCategories() {
    const categories = await this.prisma.productCategory.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: true } },
      },
    });
    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      type: c.type,
      description: c.description,
      displayOrder: c.displayOrder,
      isActive: c.isActive,
      productsCount: c._count.products,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
  }

  async listProducts(query: ListProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 15, 100);
    const skip = (page - 1) * limit;

    const where: Prisma.HostingProductWhereInput = {};

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { slug: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { tagline: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.categoryType) where.category = { type: query.categoryType };
    if (query.status) where.status = query.status;
    if (query.visibility) where.visibility = query.visibility;
    if (typeof query.isAvailable === 'boolean') {
      where.isAvailable = query.isAvailable;
    }

    const dir = query.sortOrder ?? SortOrder.ASC;
    const sortBy = query.sortBy ?? ProductSortField.DISPLAY_ORDER;
    const orderBy: Prisma.HostingProductOrderByWithRelationInput[] =
      sortBy === ProductSortField.DISPLAY_ORDER
        ? [{ displayOrder: dir }, { createdAt: 'desc' }]
        : [{ [sortBy]: dir }, { displayOrder: 'asc' }];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.hostingProduct.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
              type: true,
              isActive: true,
            },
          },
          _count: {
            select: { serverGroupLinks: true },
          },
        },
      }),
      this.prisma.hostingProduct.count({ where }),
    ]);

    return {
      items: rows.map((p) => {
        const deletion = this.computeDeletionEligibility(p);
        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          tagline: p.tagline,
          description: p.description,
          type: p.type,
          category: p.category,
          status: p.status,
          visibility: p.visibility,
          isAvailable: p.isAvailable,
          displayOrder: p.displayOrder,
          priceMonthlyLkr: Number(p.priceMonthlyLkr),
          priceRenewalUsd: Number(p.priceRenewalUsd),
          publishedAt: p.publishedAt,
          archivedAt: p.archivedAt,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          canDelete: deletion.eligible,
          deleteBlockReason: deletion.reason ?? null,
          counts: {
            serverGroups: p._count.serverGroupLinks,
            orders: null,
            activeServices: null,
          },
        };
      }),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getProductById(id: string) {
    this.assertValidId(id);
    const product = await this.prisma.hostingProduct.findUnique({
      where: { id },
      include: {
        category: true,
        serverGroupLinks: {
          include: {
            serverGroup: {
              select: {
                id: true,
                name: true,
                slug: true,
                providerType: true,
                serverType: true,
                isActive: true,
              },
            },
          },
          orderBy: { priority: 'asc' },
        },
        _count: { select: { serverGroupLinks: true } },
      },
    });
    if (!product) throw new NotFoundException('Product not found');

    const actorIds = [product.createdById, product.updatedById].filter(
      (v): v is string => Boolean(v),
    );
    const actors =
      actorIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, firstName: true, lastName: true, email: true },
          })
        : [];
    const actorMap = new Map(actors.map((a) => [a.id, a]));

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      tagline: product.tagline,
      description: product.description,
      type: product.type,
      category: product.category,
      status: product.status,
      visibility: product.visibility,
      isAvailable: product.isAvailable,
      displayOrder: product.displayOrder,
      published: product.published,
      publishedAt: product.publishedAt,
      archivedAt: product.archivedAt,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      createdBy: product.createdById
        ? (actorMap.get(product.createdById) ?? null)
        : null,
      updatedBy: product.updatedById
        ? (actorMap.get(product.updatedById) ?? null)
        : null,
      legacySummary: {
        priceMonthlyLkr: Number(product.priceMonthlyLkr),
        priceRenewalUsd: Number(product.priceRenewalUsd),
        cpu: product.cpu,
        storage: product.storage,
        domainsAllowed: product.domainsAllowed,
        trial: product.trial,
        features: product.features,
        isPopular: product.isPopular,
        whmPackageName: product.whmPackageName,
      },
      serverGroups: product.serverGroupLinks.map((link) => ({
        priority: link.priority,
        ...link.serverGroup,
      })),
      counts: {
        serverGroups: product._count.serverGroupLinks,
        orders: null,
        activeServices: null,
      },
      deletionEligibility: this.computeDeletionEligibility(product),
    };
  }

  async createProduct(dto: CreateProductDto, actor: AuthContext) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await this.resolveCategory(tx, dto.categoryId, true);
        const slug = dto.slug ? dto.slug : toProductSlug(dto.name);

        const existingSlug = await tx.hostingProduct.findUnique({
          where: { slug },
          select: { id: true },
        });
        if (existingSlug) {
          throw new ConflictException(
            `A product with slug "${slug}" already exists.`,
          );
        }

        const requestedStatus = dto.status ?? ProductStatus.DRAFT;
        if (requestedStatus === ProductStatus.ARCHIVED) {
          throw new BadRequestException(
            'New products cannot be created in ARCHIVED status.',
          );
        }

        if (requestedStatus === ProductStatus.PUBLISHED) {
          this.assertPublishable({
            name: dto.name,
            description: dto.description ?? null,
            tagline: dto.tagline ?? '',
            category,
            trial: dto.trial ?? false,
            priceMonthlyLkr: dto.priceMonthlyLkr ?? 0,
          });
        }

        let displayOrder = dto.displayOrder;
        if (displayOrder === undefined) {
          const maxOrder = await tx.hostingProduct.aggregate({
            _max: { displayOrder: true },
          });
          displayOrder = (maxOrder._max.displayOrder ?? -1) + 1;
        }

        const normalizedFeatures = Array.isArray(dto.features)
          ? dto.features.map((f) => f.trim()).filter(Boolean)
          : [];

        const created = await tx.hostingProduct.create({
          data: {
            name: dto.name,
            slug,
            tagline: dto.tagline ?? '',
            description: dto.description ?? null,
            type: mapCategoryTypeToProductType(category.type),
            categoryId: category.id,
            status: requestedStatus,
            published: requestedStatus === ProductStatus.PUBLISHED,
            publishedAt:
              requestedStatus === ProductStatus.PUBLISHED ? new Date() : null,
            visibility: dto.visibility ?? ProductVisibility.PUBLIC,
            isAvailable: dto.isAvailable ?? false,
            displayOrder,
            priceMonthlyLkr: dto.priceMonthlyLkr ?? 0,
            priceRenewalUsd: dto.priceRenewalUsd ?? 0,
            cpu: dto.cpu ?? '',
            storage: dto.storage ?? '',
            domainsAllowed: dto.domainsAllowed ?? 1,
            features: normalizedFeatures,
            isPopular: dto.isPopular ?? false,
            trial: dto.trial ?? false,
            whmPackageName: dto.whmPackageName || null,
            createdById: actor.userId,
            updatedById: actor.userId,
          },
          include: { category: true },
        });

        await this.writeAudit(tx, actor, 'PRODUCT_CREATED', created.id, {
          name: created.name,
          slug: created.slug,
          categoryId: created.categoryId,
          status: created.status,
          visibility: created.visibility,
          isAvailable: created.isAvailable,
        });

        return created;
      });
    } catch (err) {
      this.handlePrismaError(err, 'Failed to create product');
    }
  }

  async updateProduct(id: string, dto: UpdateProductDto, actor: AuthContext) {
    this.assertValidId(id);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.hostingProduct.findUnique({
          where: { id },
          include: { category: true },
        });
        if (!existing) throw new NotFoundException('Product not found');

        if (existing.status === ProductStatus.ARCHIVED) {
          throw new BadRequestException(
            'Archived products cannot be edited directly. Restore the product to Draft first.',
          );
        }

        const data: Prisma.HostingProductUpdateInput = {
          updatedById: actor.userId,
        };
        const changedFields: Record<string, unknown> = {};

        if (dto.name !== undefined && dto.name !== existing.name) {
          data.name = dto.name;
          changedFields.name = { from: existing.name, to: dto.name };
        }
        if (dto.slug !== undefined && dto.slug !== existing.slug) {
          const dup = await tx.hostingProduct.findFirst({
            where: { slug: dto.slug, id: { not: id } },
            select: { id: true },
          });
          if (dup) {
            throw new ConflictException(
              `A product with slug "${dto.slug}" already exists.`,
            );
          }
          data.slug = dto.slug;
          changedFields.slug = { from: existing.slug, to: dto.slug };
        }
        if (dto.tagline !== undefined && dto.tagline !== existing.tagline) {
          data.tagline = dto.tagline;
          changedFields.tagline = { from: existing.tagline, to: dto.tagline };
        }
        if (
          dto.description !== undefined &&
          dto.description !== existing.description
        ) {
          data.description = dto.description;
          changedFields.description = { updated: true };
        }
        if (
          dto.categoryId !== undefined &&
          dto.categoryId !== existing.categoryId
        ) {
          const category = await this.resolveCategory(tx, dto.categoryId, true);
          data.category = { connect: { id: category.id } };
          data.type = mapCategoryTypeToProductType(category.type);
          changedFields.categoryId = {
            from: existing.categoryId,
            to: category.id,
          };
        }
        if (
          dto.visibility !== undefined &&
          dto.visibility !== existing.visibility
        ) {
          data.visibility = dto.visibility;
          changedFields.visibility = {
            from: existing.visibility,
            to: dto.visibility,
          };
        }
        if (
          dto.isAvailable !== undefined &&
          dto.isAvailable !== existing.isAvailable
        ) {
          data.isAvailable = dto.isAvailable;
          changedFields.isAvailable = {
            from: existing.isAvailable,
            to: dto.isAvailable,
          };
        }
        if (
          dto.displayOrder !== undefined &&
          dto.displayOrder !== existing.displayOrder
        ) {
          data.displayOrder = dto.displayOrder;
          changedFields.displayOrder = {
            from: existing.displayOrder,
            to: dto.displayOrder,
          };
        }

        if (
          dto.priceMonthlyLkr !== undefined &&
          dto.priceMonthlyLkr !== Number(existing.priceMonthlyLkr)
        ) {
          data.priceMonthlyLkr = dto.priceMonthlyLkr;
          changedFields.priceMonthlyLkr = {
            from: Number(existing.priceMonthlyLkr),
            to: dto.priceMonthlyLkr,
          };
        }
        if (
          dto.priceRenewalUsd !== undefined &&
          dto.priceRenewalUsd !== Number(existing.priceRenewalUsd)
        ) {
          data.priceRenewalUsd = dto.priceRenewalUsd;
          changedFields.priceRenewalUsd = {
            from: Number(existing.priceRenewalUsd),
            to: dto.priceRenewalUsd,
          };
        }
        if (dto.cpu !== undefined && dto.cpu !== existing.cpu) {
          data.cpu = dto.cpu;
          changedFields.cpu = { from: existing.cpu, to: dto.cpu };
        }
        if (dto.storage !== undefined && dto.storage !== existing.storage) {
          data.storage = dto.storage;
          changedFields.storage = { from: existing.storage, to: dto.storage };
        }
        if (
          dto.domainsAllowed !== undefined &&
          dto.domainsAllowed !== existing.domainsAllowed
        ) {
          data.domainsAllowed = dto.domainsAllowed;
          changedFields.domainsAllowed = {
            from: existing.domainsAllowed,
            to: dto.domainsAllowed,
          };
        }
        if (dto.features !== undefined) {
          const cleaned = dto.features.map((f) => f.trim()).filter(Boolean);
          data.features = cleaned;
          changedFields.features = { count: cleaned.length };
        }
        if (
          dto.isPopular !== undefined &&
          dto.isPopular !== existing.isPopular
        ) {
          data.isPopular = dto.isPopular;
          changedFields.isPopular = {
            from: existing.isPopular,
            to: dto.isPopular,
          };
        }
        if (dto.trial !== undefined && dto.trial !== existing.trial) {
          data.trial = dto.trial;
          changedFields.trial = { from: existing.trial, to: dto.trial };
        }
        if (
          dto.whmPackageName !== undefined &&
          (dto.whmPackageName || null) !== existing.whmPackageName
        ) {
          data.whmPackageName = dto.whmPackageName || null;
          changedFields.whmPackageName = {
            from: existing.whmPackageName,
            to: dto.whmPackageName || null,
          };
        }

        // Prevent editing a PUBLISHED product down to LKR 0 unless Trial is enabled
        if (existing.status === ProductStatus.PUBLISHED) {
          const effectiveTrial = dto.trial ?? existing.trial;
          const effectivePrice =
            dto.priceMonthlyLkr ?? Number(existing.priceMonthlyLkr);
          if (!effectiveTrial && effectivePrice <= 0) {
            throw new BadRequestException(
              'Published non-trial products must have a monthly price greater than 0.',
            );
          }
        }

        const updated = await tx.hostingProduct.update({
          where: { id },
          data,
          include: { category: true },
        });

        await this.writeAudit(tx, actor, 'PRODUCT_UPDATED', id, {
          changedFields: Object.keys(changedFields),
          changes: changedFields,
        });

        return updated;
      });
    } catch (err) {
      this.handlePrismaError(err, 'Failed to update product');
    }
  }

  async publishProduct(id: string, actor: AuthContext) {
    this.assertValidId(id);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hostingProduct.findUnique({
        where: { id },
        include: { category: true },
      });
      if (!existing) throw new NotFoundException('Product not found');
      if (existing.status === ProductStatus.ARCHIVED) {
        throw new BadRequestException(
          'Archived products must be restored to Draft before publishing.',
        );
      }
      if (existing.status === ProductStatus.PUBLISHED) {
        throw new BadRequestException('Product is already published.');
      }

      this.assertPublishable(existing);

      const updated = await tx.hostingProduct.update({
        where: { id },
        data: {
          status: ProductStatus.PUBLISHED,
          published: true,
          publishedAt: new Date(),
          archivedAt: null,
          updatedById: actor.userId,
        },
        include: { category: true },
      });

      await this.writeAudit(tx, actor, 'PRODUCT_PUBLISHED', id, {
        name: updated.name,
        slug: updated.slug,
        previousStatus: existing.status,
      });

      return updated;
    });
  }

  async unpublishProduct(id: string, actor: AuthContext) {
    this.assertValidId(id);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hostingProduct.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Product not found');
      if (existing.status !== ProductStatus.PUBLISHED) {
        throw new BadRequestException(
          'Only published products can be unpublished.',
        );
      }

      const updated = await tx.hostingProduct.update({
        where: { id },
        data: {
          status: ProductStatus.DRAFT,
          published: false,
          updatedById: actor.userId,
        },
        include: { category: true },
      });

      await this.writeAudit(tx, actor, 'PRODUCT_UNPUBLISHED', id, {
        name: updated.name,
        slug: updated.slug,
        previousStatus: existing.status,
      });

      return updated;
    });
  }

  async archiveProduct(id: string, actor: AuthContext) {
    this.assertValidId(id);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hostingProduct.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Product not found');
      if (existing.status === ProductStatus.ARCHIVED) {
        throw new BadRequestException('Product is already archived.');
      }

      const updated = await tx.hostingProduct.update({
        where: { id },
        data: {
          status: ProductStatus.ARCHIVED,
          published: false,
          isAvailable: false,
          archivedAt: new Date(),
          updatedById: actor.userId,
        },
        include: { category: true },
      });

      await this.writeAudit(tx, actor, 'PRODUCT_ARCHIVED', id, {
        name: updated.name,
        slug: updated.slug,
        previousStatus: existing.status,
      });

      return updated;
    });
  }

  async restoreProduct(id: string, actor: AuthContext) {
    this.assertValidId(id);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hostingProduct.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Product not found');
      if (existing.status !== ProductStatus.ARCHIVED) {
        throw new BadRequestException(
          'Only archived products can be restored to Draft.',
        );
      }

      const updated = await tx.hostingProduct.update({
        where: { id },
        data: {
          status: ProductStatus.DRAFT,
          published: false,
          isAvailable: false,
          archivedAt: null,
          updatedById: actor.userId,
        },
        include: { category: true },
      });

      await this.writeAudit(tx, actor, 'PRODUCT_RESTORED', id, {
        name: updated.name,
        slug: updated.slug,
      });

      return updated;
    });
  }

  async toggleAvailability(
    id: string,
    dto: ToggleAvailabilityDto,
    actor: AuthContext,
  ) {
    this.assertValidId(id);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hostingProduct.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Product not found');
      if (existing.status === ProductStatus.ARCHIVED && dto.isAvailable) {
        throw new BadRequestException(
          'Cannot enable availability on an archived product. Restore it first.',
        );
      }

      const updated = await tx.hostingProduct.update({
        where: { id },
        data: {
          isAvailable: dto.isAvailable,
          updatedById: actor.userId,
        },
        include: { category: true },
      });

      await this.writeAudit(tx, actor, 'PRODUCT_AVAILABILITY_CHANGED', id, {
        from: existing.isAvailable,
        to: dto.isAvailable,
      });

      return updated;
    });
  }

  async reorderProducts(dto: ReorderProductsDto, actor: AuthContext) {
    const ids = dto.items.map((item) => item.id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Duplicate product IDs in reorder request');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hostingProduct.findMany({
        where: { id: { in: ids } },
        select: { id: true },
      });
      if (existing.length !== ids.length) {
        throw new BadRequestException('One or more product IDs do not exist');
      }

      for (const item of dto.items) {
        await tx.hostingProduct.update({
          where: { id: item.id },
          data: {
            displayOrder: item.displayOrder,
            updatedById: actor.userId,
          },
        });
      }

      await this.writeAudit(tx, actor, 'PRODUCTS_REORDERED', 'bulk', {
        count: dto.items.length,
        items: dto.items,
      });

      return { updated: dto.items.length };
    });
  }

  async duplicateProduct(id: string, actor: AuthContext) {
    this.assertValidId(id);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const original = await tx.hostingProduct.findUnique({
          where: { id },
        });
        if (!original) throw new NotFoundException('Product not found');

        const newName = await this.generateUniqueCopyName(tx, original.name);
        const newSlug = await this.generateUniqueCopySlug(tx, original.slug);

        const clone = await tx.hostingProduct.create({
          data: {
            name: newName,
            slug: newSlug,
            tagline: original.tagline,
            description: original.description,
            type: original.type,
            categoryId: original.categoryId,
            // Clones ALWAYS start as Draft and unavailable for safety
            status: ProductStatus.DRAFT,
            published: false,
            publishedAt: null,
            archivedAt: null,
            isAvailable: false,
            visibility: original.visibility,
            displayOrder: original.displayOrder + 1,
            priceMonthlyLkr: original.priceMonthlyLkr,
            priceRenewalUsd: original.priceRenewalUsd,
            cpu: original.cpu,
            storage: original.storage,
            domainsAllowed: original.domainsAllowed,
            trial: original.trial,
            features: original.features,
            isPopular: false,
            whmPackageName: original.whmPackageName,
            createdById: actor.userId,
            updatedById: actor.userId,
          },
          include: { category: true },
        });

        await this.writeAudit(tx, actor, 'PRODUCT_DUPLICATED', clone.id, {
          sourceProductId: original.id,
          sourceSlug: original.slug,
          newSlug: clone.slug,
        });

        return clone;
      });
    } catch (err) {
      this.handlePrismaError(err, 'Failed to duplicate product');
    }
  }

  async deleteProduct(id: string, actor: AuthContext) {
    this.assertValidId(id);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.hostingProduct.findUnique({
          where: { id },
          include: { _count: { select: { serverGroupLinks: true } } },
        });
        if (!existing) throw new NotFoundException('Product not found');

        const eligibility = this.computeDeletionEligibility(existing);
        if (!eligibility.eligible) {
          throw new ConflictException(
            eligibility.reason ||
              'This product cannot be deleted because it is linked to existing orders, invoices, or hosting services. Archive it instead.',
          );
        }

        const linkedOrdersCount = await tx.order.count({
          where: { productSlug: existing.slug },
        });
        if (linkedOrdersCount > 0) {
          throw new ConflictException(
            `This product cannot be deleted because ${linkedOrdersCount} order(s) reference it. Archive it instead.`,
          );
        }

        await tx.hostingProduct.delete({ where: { id } });

        await this.writeAudit(tx, actor, 'PRODUCT_DELETED', id, {
          name: existing.name,
          slug: existing.slug,
          previousStatus: existing.status,
        });

        return { deleted: true, id };
      });
    } catch (err) {
      this.handlePrismaError(err, 'Failed to delete product');
    }
  }
}
