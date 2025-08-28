import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { ChargeFiltersDto } from './dto/chargeFilter.dto';
import { CreateChargesService } from './create-charges.service';
import { CreateChargeDto } from './dto/createCharges.dto';

@Controller('create-charges')
export class CreateChargesController {
  constructor(private readonly chargesService: CreateChargesService) {}

  @Post()
  @ApiOperation({ summary: 'Crear un nuevo cargo' })
  @ApiResponse({ status: 201, description: 'Cargo creado exitosamente' })
  @ApiResponse({ status: 400, description: 'Datos inválidos' })
  @ApiResponse({ status: 404, description: 'Producto no encontrado' })
  async createCharge(@Body() createChargeDto: CreateChargeDto) {
    return this.chargesService.createCharge(createChargeDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtener lista de cargos con filtros' })
  @ApiQuery({ name: 'productId', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'customerEmail', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async getCharges(@Query() filters: ChargeFiltersDto) {
    return this.chargesService.getCharges(filters);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Obtener estadísticas de cargos' })
  @ApiQuery({
    name: 'from',
    required: false,
    type: String,
    description: 'Fecha inicio (ISO)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    type: String,
    description: 'Fecha fin (ISO)',
  })
  async getChargeStats(@Query('from') from?: string, @Query('to') to?: string) {
    const filters = {
      ...(from && { from: new Date(from) }),
      ...(to && { to: new Date(to) }),
    };
    return this.chargesService.getChargeStats(filters);
  }

  @Get('customer/:email')
  @ApiOperation({ summary: 'Obtener cargos de un cliente específico' })
  async getChargesByCustomer(@Param('email') customerEmail: string) {
    return this.chargesService.getChargesByCustomer(customerEmail);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener estado de un cargo específico' })
  @ApiResponse({ status: 200, description: 'Estado del cargo obtenido' })
  @ApiResponse({ status: 404, description: 'Cargo no encontrado' })
  async getChargeStatus(@Param('id') chargeId: string) {
    return this.chargesService.getChargeStatus(chargeId);
  }
}
