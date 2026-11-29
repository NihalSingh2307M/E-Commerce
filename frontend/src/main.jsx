import React from 'react'
import ReactDom from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import ShopContextProvider from './context/Shop.jsx'

// BrowserRouter ignores the viewTransition prop, so a data router is needed for the window transition to run.
const router = createBrowserRouter([
    {
        path: '*',
        element: (
            <ShopContextProvider>
                <App />
            </ShopContextProvider>
        ),
    },
])

ReactDom.createRoot(document.getElementById('root')).render(<RouterProvider router={router} />)