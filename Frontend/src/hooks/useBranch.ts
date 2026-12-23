import {useTenantStore} from '../stores/tenant.store'; export const useBranch=()=>useTenantStore(s=>s.branchId);
