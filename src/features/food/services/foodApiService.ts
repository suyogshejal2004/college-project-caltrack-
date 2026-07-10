import { FoodItem } from '../store/foodStore';
import { mapApiFoodToAppFood } from './foodMapper';
import { Logger } from '../../../utils/logger';

// TODO: Move this to your .env file in production!
const USDA_API_KEY = 'SQRNg7vxYMcQV1dGxKPpjUUqPjOiKAPoW7EN83zt';
const USDA_BASE_URL = 'https://api.nal.usda.gov/fdc/v1';

export const foodApiService = {
  searchUSDAApi: async (query: string): Promise<FoodItem[]> => {
    try {
      Logger.log(`Searching USDA API for: ${query}`);
      const response = await fetch(
        `${USDA_BASE_URL}/foods/search?api_key=${USDA_API_KEY}&query=${encodeURIComponent(
          query
        )}&pageSize=10`
      );

      if (response.status === 429) {
        Logger.warn('USDA API rate limit exceeded');
        throw new Error('OVER_RATE_LIMIT');
      }
      if (!response.ok) {
        Logger.error('USDA API responded with error', response.status);
        throw new Error('API_ERROR');
      }

      const data = await response.json();

      return data.foods.map((usdaFood: any) =>
        mapApiFoodToAppFood(usdaFood)
      );
    } catch (error) {
      Logger.error('USDA API Search Failed:', error);
      throw error;
    }
  },
};
