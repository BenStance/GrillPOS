import * as argon2 from 'argon2';
describe('password hashing', () => {
  it('hashes and verifies without storing plaintext', async () => {
    const password = 'StrongPassword123!';
    const hash = await argon2.hash(password);
    expect(hash).not.toBe(password);
    expect(await argon2.verify(hash, password)).toBe(true);
    expect(await argon2.verify(hash, 'wrong')).toBe(false);
  });
});
