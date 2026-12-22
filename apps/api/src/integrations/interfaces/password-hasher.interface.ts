export interface IPasswordHasher {
  readonly algorithmName: string;
  hash(plainPassword: string): Promise<string>;
  verify(plainPassword: string, hashedPassword: string): Promise<boolean>;
}
