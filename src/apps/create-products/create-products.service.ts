import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { CreateProductDto } from './dto/product.dto';

@Injectable()
export class CreateProductsService {
  constructor(private prisma: PrismaService) {}

  async createProduct(createProductDto: CreateProductDto) {
    const product = await this.prisma.product.create({
      data: {
        name: createProductDto.name,
        description: createProductDto.description,
        price: createProductDto.price,
        currency: createProductDto.currency || 'MXN',
        category: createProductDto.category,
        isActive: createProductDto.isActive ?? true,
      },
    });

    return {
      success: true,
      message: 'Producto creado exitosamente',
      product,
    };
  }

  async getAllProducts() {
    const products = await this.prisma.product.findMany();
    return products;
  }

  async getProductByID(productId: number) {
    const product = await this.prisma.product.findFirst();

    if (!product) {
      return { message: 'product not found' };
    }
    return product;
  }
}
