import { Module } from '@nestjs/common';
import { CreateChargesController } from './create-charges.controller';
import { CreateChargesService } from './create-charges.service';
import { OpenPayModule } from 'src/utils/open-pay/open-pay.module';
import { PrismaModule } from 'src/config/prisma/prisma.module';

@Module({
  imports: [PrismaModule, OpenPayModule],
  controllers: [CreateChargesController],
  providers: [CreateChargesService],
  exports: [CreateChargesService],
})
export class CreateChargesModule {}
