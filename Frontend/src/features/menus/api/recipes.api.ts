import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type {
  Recipe,
  RecipeCost,
  RecipeDetails,
  RecipeIngredientsInput,
  RecipeInput,
} from "../menus.types";

export const recipesApi = {
  recipes: (menuItemId: string, options?: ApiRequestOptions) =>
    api.get<Recipe[]>(
      `/menu-items/${pathSegment(menuItemId)}/recipes`,
      options,
    ),
  recipe: (
    menuItemId: string,
    payload: RecipeInput,
    options?: ApiRequestOptions,
  ) =>
    api.post<Recipe>(
      `/menu-items/${pathSegment(menuItemId)}/recipes`,
      payload,
      options,
    ),
  getRecipe: (id: string, options?: ApiRequestOptions) =>
    api.get<RecipeDetails>(`/recipes/${pathSegment(id)}`, options),
  ingredients: (
    id: string,
    payload: RecipeIngredientsInput,
    options?: ApiRequestOptions,
  ) =>
    api.put<RecipeDetails["ingredients"]>(
      `/recipes/${pathSegment(id)}/ingredients`,
      payload,
      options,
    ),
  activate: (id: string, options?: ApiRequestOptions) =>
    api.post<Recipe>(
      `/recipes/${pathSegment(id)}/activate`,
      undefined,
      options,
    ),
  cost: (id: string, options?: ApiRequestOptions) =>
    api.get<RecipeCost>(`/recipes/${pathSegment(id)}/cost`, options),
};
