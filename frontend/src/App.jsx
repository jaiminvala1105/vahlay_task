import { useState } from 'react'
import FileUpload from './components/FileUpload'
import './index.css'
import meshBg from './assets/mesh-bg.png'

function App() {
  return (
    <div className="app-container" style={{ backgroundImage: `url(${meshBg})` }}>
      <div className="main-card">
        <div className="header-content">
          <h1>Vahlay Task</h1>
          <p>Seamlessly transfer large files with style.</p>
        </div>
        <FileUpload />
      </div>
    </div>
  )
}

export default App
