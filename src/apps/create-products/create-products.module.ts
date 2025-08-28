import { Module } from '@nestjs/common';
import { CreateProductsController } from './create-products.controller';
import { CreateProductsService } from './create-products.service';
import { PrismaModule } from 'src/config/prisma/prisma.module';
import { PrismaService } from 'src/config/prisma/prisma.service';

@Module({
  imports: [PrismaModule],
  controllers: [CreateProductsController],
  providers: [CreateProductsService, PrismaService],
})
export class CreateProductsModule {}
