import type { ResultAsync } from 'neverthrow';
import type { RepositoryError } from '../../errors/repository-error';

export interface OrderTaxContext {
  orderId: number;
  eventId: number;
  shotgunerId: number;
  currency: string;
  connectedAccountCountryIso2: string;
  b2cVatRate: number;
}

export interface OrderTaxContextProjection {
  findByOrderId(orderId: number): ResultAsync<OrderTaxContext | null, RepositoryError>;
}
