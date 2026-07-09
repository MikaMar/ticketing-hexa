export class Organization {
  constructor(
    public readonly id: string,
    public readonly name: string,
  ) {}

  toJson() {
    return {
      id: this.id,
      name: this.name,
    };
  }
}
