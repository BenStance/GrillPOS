import { validate } from 'class-validator';
import { ChangePasswordDto } from './auth.dto.js';
describe('password policy', () => {
  it('rejects weak passwords', async () => {
    const dto = Object.assign(new ChangePasswordDto(), {
      currentPassword: 'old',
      newPassword: 'password',
    });
    expect(await validate(dto)).not.toHaveLength(0);
  });
  it('accepts a strong password', async () => {
    const dto = Object.assign(new ChangePasswordDto(), {
      currentPassword: 'old',
      newPassword: 'SecurePass1!',
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});
