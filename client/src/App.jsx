import { RouterProvider } from 'react-router';
import { AuthProvider } from './utils/authContext';
import { FavoritesProvider } from './utils/favoritesContext';
import { ThemeProvider } from './utils/themeContext';
import { router } from './routes';
import { Toaster } from 'sonner';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FavoritesProvider>
          <RouterProvider router={router} />
          <Toaster position="top-right" richColors />
        </FavoritesProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
