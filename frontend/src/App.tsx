import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";

import HomePage from "./pages/Home/HomePage";
import ProductsPage from "./pages/Products/ProductsPage";
import ProductDetailPage from "./pages/Products/ProductDetailPage";
import CartPage from "./pages/Cart/CartPage";
import LoginPage from "./pages/Login/LoginPage";
import RegisterPage from "./pages/Register/RegisterPage";
import AddressesPage from "./pages/Addresses/AddressesPage";
import CheckoutPage from "./pages/Checkout/CheckoutPage";
import OrdersPage from "./pages/Orders/OrdersPage";
import AdminDashboardPage from "./pages/Admin/AdminDashboardPage";
import AdminOrdersPage from "./pages/Admin/AdminOrdersPage";
import AdminProductsPage from "./pages/Admin/AdminProductsPage";
import AdminInventoryPage from "./pages/Admin/AdminInventoryPage";
import AdminCustomersPage from "./pages/Admin/AdminCustomersPage";

import ProtectedRoute from "./components/auth/ProtectedRoute";
import PublicRoute from "./components/auth/PublicRoute";
import AdminRoute from "./components/auth/AdminRoute";

import VerifyEmailPage from "./pages/VerifyEmail/VerifyEmailPage";
import OrderSuccessPage from "./pages/Orders/OrderSuccessPage";
import PaymentReturnPage from "./pages/Payments/PaymentReturnPage";
import PaymentCancelledPage from "./pages/Payments/PaymentCancelledPage";
import OrderTrackingPage from "./pages/Orders/OrderTrackingPage";
import FavouritesPage from "./pages/Favourites/FavouritesPage";
import ProfilePage from "./pages/Profile/ProfilePage";
import ProfileEditPage from "./pages/Profile/ProfileEditPage";
import ChangePasswordPage from "./pages/Profile/ChangePasswordPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public storefront */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />

          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />

          <Route
            path="/register"
            element={
              <PublicRoute>
                <RegisterPage />
              </PublicRoute>
            }
          />

          <Route
            path="/addresses"
            element={
              <ProtectedRoute>
                <AddressesPage />
              </ProtectedRoute>
            }
          />

          <Route path="/checkout" element={<CheckoutPage />} />

          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />

          <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
          <Route path="/order-success/:orderId" element={<OrderSuccessPage />} />
          <Route path="/payment-return" element={<PaymentReturnPage />} />
          <Route path="/payment-cancelled" element={<PaymentCancelledPage />} />

          <Route
            path="/orders/:orderId"
            element={
              <ProtectedRoute>
                <OrderTrackingPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/favourites"
            element={
              <ProtectedRoute>
                <FavouritesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile/edit"
            element={
              <ProtectedRoute>
                <ProfileEditPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile/change-password"
            element={
              <ProtectedRoute>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Admin */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          {/* Dashboard */}
          <Route index element={<AdminDashboardPage />} />

          {/* Implemented admin pages */}
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="catalogue" element={<AdminProductsPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />

          {/* Temporary redirects until these pages are implemented */}
          <Route path="payments" element={<Navigate to="/admin/orders" replace />} />
          <Route path="reviews" element={<Navigate to="/admin/orders" replace />} />
          <Route path="analytics" element={<Navigate to="/admin/orders" replace />} />
          <Route path="settings" element={<Navigate to="/admin/orders" replace />} />
          <Route path="admins" element={<Navigate to="/admin/orders" replace />} />
          <Route path="activity-logs" element={<Navigate to="/admin/orders" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}