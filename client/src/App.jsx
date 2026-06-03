import React, { useState, useEffect } from 'react'
import CashierPOS from './pages/CashierPOS'
import KitchenDisplay from './pages/KitchenDisplay'
import OwnerDashboard from './pages/OwnerDashboard'
import InventoryPage from './pages/InventoryPage'
import HistoryPage from './pages/HistoryPage'
import SettingsPage from './pages/SettingsPage'
import LoginPage from './pages/LoginPage'
import AccountPage from './pages/AccountPage'
import MainLayout from './components/MainLayout'
import authService from './services/authService'

import { Capacitor } from '@capacitor/core'

function App() {
  const [user, setUser] = useState(authService.getCurrentUser())
  const isNative = Capacitor.isNativePlatform()
  
  // State for current active view
  const [view, setView] = useState('cashier')

  useEffect(() => {
    const currentUser = authService.getCurrentUser()
    if (currentUser) {
      setUser(currentUser)
      // Set initial view based on role: Owners go to owner dashboard (if web), cashiers always go to POS
      if (currentUser.role === 'owner') {
        setView(isNative ? 'cashier' : 'owner')
      } else {
        setView('cashier')
      }
    }
  }, [])

  if (!user) {
    return (
      <LoginPage 
        onLoginSuccess={(userData) => {
          setUser(userData)
          if (userData.role === 'owner') {
            setView(isNative ? 'cashier' : 'owner')
          } else {
            setView('cashier')
          }
        }} 
      />
    )
  }

  const isOwner = user.role === 'owner'
  
  // Robust Route Guard: Cashiers/Staff can only access POS, Kitchen, and History
  const allowedViews = isOwner 
    ? ['cashier', 'kitchen', 'owner', 'products', 'history', 'settings', 'account'] 
    : ['cashier', 'kitchen', 'history', 'account']
    
  const safeView = allowedViews.includes(view) ? view : 'cashier'

  return (
    <MainLayout user={user} currentView={safeView} setView={setView}>
      {safeView === 'cashier' && <CashierPOS />}
      {safeView === 'kitchen' && <KitchenDisplay />}
      {isOwner && safeView === 'owner' && <OwnerDashboard tenantId={user.tenant_id} />}
      {isOwner && safeView === 'products' && <InventoryPage />}
      {safeView === 'history' && <HistoryPage />}
      {isOwner && safeView === 'settings' && <SettingsPage />}
      {safeView === 'account' && <AccountPage setView={setView} />}
    </MainLayout>
  )
}

export default App
