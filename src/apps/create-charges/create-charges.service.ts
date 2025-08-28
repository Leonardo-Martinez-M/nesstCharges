import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { OpenPayService } from 'src/utils/open-pay/open-pay.service';
import { CreateChargeDto } from './dto/createCharges.dto';

@Injectable()
export class CreateChargesService {
   constructor(
    private readonly prismaService: PrismaService,
    private readonly openPayService: OpenPayService,
  ) {}

  /**
   * Crear un nuevo cargo (punto de entrada principal)
   */
  async createCharge(createChargeDto: CreateChargeDto) {
    try {
      // 1. Validar que el producto existe y está activo
      const product = await this.validateProduct(createChargeDto.productId);

      // 2. Validar método de pago vs datos requeridos
      this.validatePaymentMethod(createChargeDto);

      // 3. Procesar el cargo a través de OpenPay
      const chargeResult = await this.openPayService.processCharge({
        product,
        customer: createChargeDto.customer,
        card: createChargeDto.card,
        method: createChargeDto.method,
        description: createChargeDto.description,
        orderId: createChargeDto.order_id,
        metadata: createChargeDto.metadata,
      });

      // 4. Guardar el cargo en nuestra base de datos
      const savedCharge = await this.saveCharge(chargeResult, createChargeDto);

      return {
        success: chargeResult.success,
        message: chargeResult.message,
        charge: this.formatChargeResponse(savedCharge, chargeResult),
      };

    } catch (error) {
      // Si es un error conocido, lo re-lanzamos
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }

      // Para otros errores, guardamos el intento fallido y lanzamos error genérico
      await this.saveFailedCharge(createChargeDto, error.message);
      throw new BadRequestException({
        success: false,
        message: 'Error procesando el cargo',
        error: error.message,
      });
    }
  }

  /**
   * Obtener el estado actual de un cargo
   */
  async getChargeStatus(chargeId: string) {
    const charge = await this.findChargeById(chargeId);
    
    // Sincronizar estado con OpenPay
    const updatedStatus = await this.openPayService.getChargeStatus(charge.openpayId);
    
    // Actualizar en BD si el estado cambió
    if (charge.status !== updatedStatus.status) {
      await this.updateChargeStatus(chargeId, updatedStatus);
    }

    return this.formatChargeResponse(charge, updatedStatus);
  }

  /**
   * Obtener lista de cargos con filtros
   */
  async getCharges(filters: ChargeFiltersDto) {
    const charges = await this.prismaService.charge.findMany({
      where: this.buildWhereClause(filters),
      include: { product: true },
      orderBy: { creationDate: 'desc' },
      take: filters.limit || 50,
      skip: filters.offset || 0,
    });

    return {
      charges: charges.map(charge => this.formatChargeListItem(charge)),
      total: await this.countCharges(filters),
      filters,
    };
  }

  /**
   * Obtener cargos por cliente
   */
  async getChargesByCustomer(customerEmail: string) {
    return this.getCharges({ customerEmail });
  }

  /**
   * Obtener estadísticas de cargos
   */
  async getChargeStats(filters?: { from?: Date; to?: Date }) {
    const whereClause: any = {};
    
    if (filters?.from || filters?.to) {
      whereClause.creationDate = {};
      if (filters.from) whereClause.creationDate.gte = filters.from;
      if (filters.to) whereClause.creationDate.lte = filters.to;
    }

    const [totalCharges, successfulCharges, totalAmount] = await Promise.all([
      this.prismaService.charge.count({ where: whereClause }),
      this.prismaService.charge.count({ 
        where: { ...whereClause, status: 'completed' } 
      }),
      this.prismaService.charge.aggregate({
        where: { ...whereClause, status: 'completed' },
        _sum: { amount: true }
      })
    ]);

    return {
      totalCharges,
      successfulCharges,
      failedCharges: totalCharges - successfulCharges,
      successRate: totalCharges > 0 ? (successfulCharges / totalCharges * 100).toFixed(2) : 0,
      totalAmount: Number(totalAmount._sum.amount || 0),
    };
  }

  // ========== MÉTODOS PRIVADOS ==========

  private async validateProduct(productId: number) {
    const product = await this.prismaService.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException(`Producto con ID ${productId} no encontrado`);
    }

    if (!product.isActive) {
      throw new BadRequestException('El producto no está disponible para compra');
    }

    return product;
  }

  private validatePaymentMethod(createChargeDto: CreateChargeDto) {
    if (createChargeDto.method === 'card' && !createChargeDto.card) {
      throw new BadRequestException('Se requieren datos de tarjeta para el método de pago seleccionado');
    }
  }

  private async saveCharge(chargeResult: any, createChargeDto: CreateChargeDto) {
    return await this.prismaService.charge.create({
      data: {
        openpayId: chargeResult.openpayId,
        productId: createChargeDto.productId,
        amount: chargeResult.amount,
        currency: chargeResult.currency,
        method: createChargeDto.method,
        status: chargeResult.status,
        customerId: chargeResult.customerId,
        customerName: `${createChargeDto.customer.name} ${createChargeDto.customer.lastName}`,
        customerEmail: createChargeDto.customer.email,
        description: chargeResult.description,
        orderId: chargeResult.orderId,
        metadata: createChargeDto.metadata,
        creationDate: new Date(chargeResult.creationDate),
        operationDate: chargeResult.operationDate ? new Date(chargeResult.operationDate) : null,
        authorizationCode: chargeResult.authorization,
      },
    });
  }

  private async saveFailedCharge(createChargeDto: CreateChargeDto, errorMessage: string) {
    try {
      await this.prismaService.charge.create({
        data: {
          openpayId: `failed-${Date.now()}`,
          productId: createChargeDto.productId,
          amount: 0,
          currency: 'MXN',
          method: createChargeDto.method,
          status: 'failed',
          customerId: null,
          customerName: `${createChargeDto.customer.name} ${createChargeDto.customer.lastName}`,
          customerEmail: createChargeDto.customer.email,
          description: createChargeDto.description || 'Intento de pago fallido',
          orderId: createChargeDto.order_id || `FAILED-${Date.now()}`,
          metadata: createChargeDto.metadata,
          creationDate: new Date(),
          errorMessage: errorMessage,
        },
      });
    } catch (error) {
      console.error('Error guardando intento fallido:', error);
    }
  }

  private async findChargeById(chargeId: string) {
    const charge = await this.prismaService.charge.findUnique({
      where: { id: chargeId },
      include: { product: true },
    });

    if (!charge) {
      throw new NotFoundException(`Cargo con ID ${chargeId} no encontrado`);
    }

    return charge;
  }

  private async updateChargeStatus(chargeId: string, statusData: any) {
    return await this.prismaService.charge.update({
      where: { id: chargeId },
      data: {
        status: statusData.status,
        operationDate: statusData.operationDate ? new Date(statusData.operationDate) : null,
        authorizationCode: statusData.authorization,
      },
    });
  }

  private buildWhereClause(filters: ChargeFiltersDto) {
    const where: any = {};
    
    if (filters.productId) where.productId = filters.productId;
    if (filters.status) where.status = filters.status;
    if (filters.customerEmail) where.customerEmail = filters.customerEmail;

    return where;
  }

  private async countCharges(filters: ChargeFiltersDto) {
    return await this.prismaService.charge.count({
      where: this.buildWhereClause(filters),
    });
  }

  private formatChargeResponse(charge: any, additionalData?: any) {
    return {
      id: charge.id,
      openpayId: charge.openpayId,
      status: charge.status,
      amount: Number(charge.amount),
      currency: charge.currency,
      method: charge.method,
      creation_date: charge.creationDate,
      operation_date: charge.operationDate,
      authorization: charge.authorizationCode,
      description: charge.description,
      order_id: charge.orderId,
      product: charge.product ? {
        id: charge.product.id,
        name: charge.product.name,
        description: charge.product.description,
      } : null,
      customer: {
        name: charge.customerName,
        email: charge.customerEmail,
      },
      metadata: charge.metadata,
      ...additionalData,
    };
  }

  private formatChargeListItem(charge: any) {
    return {
      id: charge.id,
      status: charge.status,
      amount: Number(charge.amount),
      currency: charge.currency,
      method: charge.method,
      creation_date: charge.creationDate,
      customer: {
        name: charge.customerName,
        email: charge.customerEmail,
      },
      product: {
        id: charge.product.id,
        name: charge.product.name,
      },
      order_id: charge.orderId,
    };
  }
}
 
}
