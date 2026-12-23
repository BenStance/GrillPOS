import { NumberSequencesService } from './number-sequences.service.js';

describe('NumberSequencesService.preview', () => {
  const base = {
    prefix: 'BR-{YYYY}-', suffix: null, nextNumber: '12', incrementBy: 1,
    padding: 4, resetPeriod: 'NEVER', lastResetDate: '2026-10-18',
  };
  const make = (row: object | null = base) => {
    const repo = {
      findOneBy: jest.fn().mockResolvedValue(row),
      manager: { query: jest.fn().mockResolvedValue([{ today: '2026-10-19' }]) },
      save: jest.fn(),
    };
    const branches = { existsBy: jest.fn().mockResolvedValue(true) };
    return { service: new NumberSequencesService(repo as never, branches as never), repo, branches };
  };

  it('returns the next formatted number without advancing the sequence', async () => {
    const { service, repo } = make();
    await expect(service.preview('business-1', 'BRANCH')).resolves.toMatchObject({ configured: true, preview: 'BR-2026-0012' });
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.findOneBy).toHaveBeenCalledWith({ businessId: 'business-1', branchId: expect.anything(), documentType: 'BRANCH', isActive: true });
  });

  it('shows the first number at a reset boundary without writing it', async () => {
    const { service, repo } = make({ ...base, resetPeriod: 'DAILY' });
    await expect(service.preview('business-1', 'BRANCH')).resolves.toMatchObject({ preview: 'BR-2026-0001' });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('does not expose another business branch', async () => {
    const { service, branches } = make();
    branches.existsBy.mockResolvedValue(false);
    await expect(service.preview('business-1', 'SERVICE_TABLE', 'branch-2')).rejects.toThrow('Branch not found');
  });
});
