import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type {
  Menu,
  MenuCategory,
  MenuCategoryInput,
  MenuInput,
  MenuItem,
  MenuItemInput,
  PreparationStation,
  StationInput,
} from "../menus.types";

export const menusApi = {
  stations: (options?: ApiRequestOptions) =>
    api.get<PreparationStation[]>("/preparation-stations", options),
  createStation: (payload: StationInput, options?: ApiRequestOptions) =>
    api.post<PreparationStation>("/preparation-stations", payload, options),
  station: (id: string, options?: ApiRequestOptions) =>
    api.get<PreparationStation>(
      `/preparation-stations/${pathSegment(id)}`,
      options,
    ),
  updateStation: (
    id: string,
    payload: StationInput,
    options?: ApiRequestOptions,
  ) =>
    api.put<PreparationStation>(
      `/preparation-stations/${pathSegment(id)}`,
      payload,
      options,
    ),
  stationStatus: (
    id: string,
    payload: { value: boolean },
    options?: ApiRequestOptions,
  ) =>
    api.patch(
      `/preparation-stations/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  menus: (options?: ApiRequestOptions) => api.get<Menu[]>("/menus", options),
  createMenu: (payload: MenuInput, options?: ApiRequestOptions) =>
    api.post<Menu>("/menus", payload, options),
  menu: (id: string, options?: ApiRequestOptions) =>
    api.get<Menu>(`/menus/${pathSegment(id)}`, options),
  updateMenu: (id: string, payload: MenuInput, options?: ApiRequestOptions) =>
    api.put<Menu>(`/menus/${pathSegment(id)}`, payload, options),
  menuStatus: (
    id: string,
    payload: { value: boolean },
    options?: ApiRequestOptions,
  ) => api.patch(`/menus/${pathSegment(id)}/status`, payload, options),
  setDefault: (id: string, options?: ApiRequestOptions) =>
    api.post(`/menus/${pathSegment(id)}/set-default`, undefined, options),
  branches: (
    id: string,
    payload: { branchIds: string[] },
    options?: ApiRequestOptions,
  ) =>
    api.put<Array<{ id: string; menu_id: string; branch_id: string }>>(
      `/menus/${pathSegment(id)}/branches`,
      payload,
      options,
    ),
  categories: (menuId: string, options?: ApiRequestOptions) =>
    api.get<MenuCategory[]>(
      `/menus/${pathSegment(menuId)}/categories`,
      options,
    ),
  category: (
    menuId: string,
    payload: MenuCategoryInput,
    options?: ApiRequestOptions,
  ) =>
    api.post<MenuCategory>(
      `/menus/${pathSegment(menuId)}/categories`,
      payload,
      options,
    ),
  categoryStatus: (
    menuId: string,
    id: string,
    payload: { value: boolean },
    options?: ApiRequestOptions,
  ) =>
    api.patch(
      `/menus/${pathSegment(menuId)}/categories/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  items: (menuId: string, options?: ApiRequestOptions) =>
    api.get<MenuItem[]>(`/menus/${pathSegment(menuId)}/items`, options),
  item: (menuId: string, payload: MenuItemInput, options?: ApiRequestOptions) =>
    api.post<MenuItem>(`/menus/${pathSegment(menuId)}/items`, payload, options),
  getItem: (id: string, options?: ApiRequestOptions) =>
    api.get<MenuItem>(`/menu-items/${pathSegment(id)}`, options),
  availability: (
    id: string,
    payload: { value: boolean },
    options?: ApiRequestOptions,
  ) =>
    api.patch<MenuItem>(
      `/menu-items/${pathSegment(id)}/availability`,
      payload,
      options,
    ),
  itemStatus: (
    id: string,
    payload: { value: boolean },
    options?: ApiRequestOptions,
  ) =>
    api.patch<MenuItem>(
      `/menu-items/${pathSegment(id)}/status`,
      payload,
      options,
    ),
};
