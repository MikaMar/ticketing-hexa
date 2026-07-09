import type { ResultAsync } from 'neverthrow';
import type { RepositoryError } from '../errors/repository-error';

export interface CountryVatRates {
  b2bVat: number;
  b2cVat: number;
}

export interface CountryVatRatesPort {
  getRates(countryIso2: string): ResultAsync<CountryVatRates, RepositoryError>;
}
