import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

const API_KEY = "Phu1Vles0a3FSV6hFS99i57yKIJXGWowSxAofu6b"; // 🔑 add your key here

const DummyScreen = () => {
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const cache = useRef<any>({});
  const debounceRef = useRef<any>(null);
  const lastCallTime = useRef(0);

  const fetchFood = async (searchText: string) => {
    const key = searchText.toLowerCase().trim();

    if (!key) return;

    // ✅ Cache check
    if (cache.current[key]) {
      setFoods(cache.current[key]);
      return;
    }

    // ✅ Rate limit
    const now = Date.now();
    if (now - lastCallTime.current < 800) {
      return;
    }
    lastCallTime.current = now;

    setLoading(true);

    try {
      const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(
        key
      )}&pageSize=10&api_key=${API_KEY}`;

      const res = await fetch(url);
      const data = await res.json();

      const mappedData =
        data.foods?.map((item: any) => {
          const nutrients = item.foodNutrients || [];

          const getNutrient = (name: string) =>
            nutrients.find((n: any) => n.nutrientName === name)?.value || 0;

          return {
            product_name: item.description,
            nutriments: {
              'energy-kcal_100g': getNutrient('Energy'),
              proteins_100g: getNutrient('Protein'),
              carbohydrates_100g: getNutrient('Carbohydrate, by difference'),
              fat_100g: getNutrient('Total lipid (fat)'),
            },
          };
        }) || [];

      // ✅ Save to cache
      cache.current[key] = mappedData;

      setFoods(mappedData);
    } catch (error) {
      console.log('❌ Fetch Error:', error);

      setFoods([
        {
          product_name: 'Something went wrong 😢',
          nutriments: {},
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Debounced search
  const handleSearch = (text: string) => {
    setQuery(text);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      fetchFood(text);
    }, 600);
  };

  const renderItem = ({ item }: any) => {
    const n = item.nutriments || {};

    return (
      <View style={styles.card}>
        <Text style={styles.title}>{item.product_name}</Text>

        <Text>🔥 {n['energy-kcal_100g'] || 0} kcal</Text>
        <Text>🍗 Protein: {n.proteins_100g || 0}g</Text>
        <Text>🍞 Carbs: {n.carbohydrates_100g || 0}g</Text>
        <Text>🧈 Fat: {n.fat_100g || 0}g</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <TextInput
        placeholder="Search food (e.g. egg, rice)"
        value={query}
        onChangeText={handleSearch}
        style={styles.input}
      />

      {loading && <ActivityIndicator size="large" />}

      <FlatList
        data={foods}
        keyExtractor={(item, index) => index.toString()}
        renderItem={renderItem}
      />
    </View>
  );
};

export default DummyScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    marginTop: 40,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    borderRadius: 8,
  },
  card: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    marginTop: 10,
    borderRadius: 10,
  },
  title: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 5,
  },
});