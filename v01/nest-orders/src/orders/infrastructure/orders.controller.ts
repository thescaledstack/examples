import { Body, Controller, Post, UnprocessableEntityException } from '@nestjs/common';
import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';
import { OrderTooLargeError, PlaceOrder } from '../application/place-order.js';

class CreateOrderDto {
  @IsString() userId!: string;
  @IsArray() @ArrayNotEmpty() items!: { price: number; qty: number }[];
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly placeOrder: PlaceOrder) {}

  @Post()
  async create(@Body() dto: CreateOrderDto) {
    try {
      return await this.placeOrder.execute(dto);
    } catch (e) {
      if (e instanceof OrderTooLargeError) throw new UnprocessableEntityException('over limit');
      throw e;
    }
  }
}
