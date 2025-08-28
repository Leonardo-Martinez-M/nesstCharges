import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CreateProductsService } from './create-products.service';
import { CreateProductDto } from './dto/product.dto';

@Controller('create-products')
export class CreateProductsController {
  constructor(private productsService: CreateProductsService) {}

  @Post()
  async createProduct(@Body() newProduct: CreateProductDto) {
    return await this.productsService.createProduct(newProduct);
  }

  @Get()
  async getAllProducts() {
    return await this.productsService.getAllProducts();
  }

  @Get('/:id')
  async getProductById(@Param('id') productId: number) {
    return await this.productsService.getProductByID(productId);
  }
}
