import { createContext, useContext, useState } from 'react';

const FavoritesContext = createContext(undefined);

export function FavoritesProvider({ children }) {
  const [favorites, setFavorites] = useState([]);

  const addFavorite = (hotelId) => {
    setFavorites(prev => [...prev, hotelId]);
  };

  const removeFavorite = (hotelId) => {
    setFavorites(prev => prev.filter(id => id !== hotelId));
  };

  const isFavorite = (hotelId) => {
    return favorites.includes(hotelId);
  };

  return (
    <FavoritesContext.Provider value={{ favorites, addFavorite, removeFavorite, isFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within FavoritesProvider');
  }
  return context;
}
