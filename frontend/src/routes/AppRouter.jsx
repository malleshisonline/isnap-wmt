import React from 'react'
import { Route,Routes } from 'react-router-dom'

import LoginPage from '../features/auth/pages/LoginPage'

const AppRouter = () => {
  return (
   <Routes>
    <Route path='login' element={<LoginPage/>}/>
   </Routes>
  )
}

export default AppRouter
