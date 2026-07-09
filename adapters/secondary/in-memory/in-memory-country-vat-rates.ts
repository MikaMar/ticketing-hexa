import { errAsync, okAsync, type ResultAsync } from 'neverthrow';
import type {
  CountryVatRates,
  CountryVatRatesPort,
} from '../../../domain/ports/country-vat-rates-port';
import { RepositoryError } from '../../../domain/errors/repository-error';

export class InMemoryCountryVatRates implements CountryVatRatesPort {
  private rows = new Map<string, CountryVatRates>();

  seed(countryIso2: string, rates: CountryVatRates): void {
    this.rows.set(countryIso2, rates);
  }

  getRates(countryIso2: string): ResultAsync<CountryVatRates, RepositoryError> {
    const rates = this.rows.get(countryIso2);
    if (!rates) {
      return errAsync(new RepositoryError(`No VAT rates seeded for country "${countryIso2}"`));
    }
    return okAsync(rates);
  }
}
