<meta name="description" content="Inayat Ali  - Computer Systems Engineer passionate about AI, Data Science, and building cool things with code.">
...
<meta property="og:title" content="Inayat Ali  - AI & Data Science Enthusiast">
<meta property="og:description" content="Computer Systems Engineer | Exploring Network Automation & Web Dev">
<meta property="og:type" content="website">
<title>Inayat Ali  | AI & Data Science Enthusiast</title><meta name="description" content="Computer Systems Engineer at MUET building real-world Python apps, network security tools, and AI-powered dashboards.">
...
<meta property="og:title" content="Inayat Ali | Python Developer & Systems Engineer">
<meta property="og:description" content="Computer Systems Engineer at MUET building real-world Python apps, network security tools, and AI-powered dashboards.">
<meta property="og:type" content="website">
<title>Inayat Ali | Python Developer & Systems Engineer</title><div align="center">

# 🌐 Inayat Ali  — Personal Portfolio

![Portfolio Preview](portfolio.jpeg)

### A modern, dark-themed personal portfolio website built to showcase my skills, projects, and professional journey.

[![Live Demo](https://img.shields.io/badge/🌍_Live_Demo-inayatshar.me-14b8a6?style=for-the-badge&logo=googlechrome&logoColor=white)](https://inayatshar.me)
&nbsp;
[![GitHub Stars](https://img.shields.io/github/stars/inayat-engineer/Portfolio?style=for-the-badge&color=3b82f6)](https://github.com/inayat-engineer/Portfolio/stargazers)
&nbsp;
[![License](https://img.shields.io/badge/License-MIT-0ea5e9?style=for-the-badge)](LICENSE)

</div>

---

## 📖 About

Welcome! This is the source code for my **personal portfolio website** — a fully responsive, dark-themed showcase of who I am, what I build, and where I'm headed. Designed with a **Cyber / Glassmorphism** aesthetic, it reflects my passion for clean design, modern web technologies, and continuous learning as a **Computer Systems Engineering** student and **AI / Data Science** enthusiast.

> *"I am always doing that which I cannot do, in order that I may learn how to do it."*

---

## 🌍 Live Demo

Check out the live version of this portfolio here:

<div align="center">

### 👉 [**inayatshar.me**](https://inayatshar.me) 👈

</div>

---

## ✨ Features

| | Feature | Description |
|---|---|---|
| 📱 | **Fully Responsive** | Mobile-first design that looks pixel-perfect on all screen sizes |
| 🎨 | **Cyber / Dark UI** | Sleek dark theme with Glassmorphism effects, gradient accents, and glowing elements |
| 🌐 | **Interactive 3D Scene** | Three.js "network core": glowing nodes, live data packets, orbit rings and bloom, choreographed to scroll and mouse |
| 🔮 | **3D Skill Sphere** | Drag-to-spin sphere of technologies |
| ✨ | **Scroll Animations** | Scroll-triggered reveals, 3D tilt cards and magnetic buttons |
| 📈 | **Dynamic Skill Bars** | Animated progress bars that come to life as you scroll into view |
| 🃏 | **Interactive Project Cards** | Hover effects and clean layouts to showcase featured work |
| ✉️ | **AJAX Contact Form** | Fully functional contact form via Formspree — no page reloads required |
| 📄 | **Downloadable Resume** | One-click resume download directly from the hero section |
| 🧭 | **Smooth Navigation** | Fixed navbar with active-section highlighting and smooth scrolling |
| 📱 | **Mobile Slide-out Menu** | Elegant animated mobile navigation with overlay |
| 🎭 | **Floating Animations** | Subtle floating elements and pulse-glow effects for a polished feel |

---

## 🛠️ Built With

<div align="center">

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Font Awesome](https://img.shields.io/badge/Font_Awesome-528DD7?style=for-the-badge&logo=fontawesome&logoColor=white)
![Formspree](https://img.shields.io/badge/Formspree-Contact_Form-ff4081?style=for-the-badge)

</div>

| Technology | Purpose |
|---|---|
| **HTML5** | Semantic markup & page structure |
| **Three.js** | WebGL 3D background, post-processing bloom |
| **CSS3** | Glassmorphism, responsive layout, animations |
| **JavaScript** | Interactivity, form handling, navigation logic & animations |
| **Font Awesome** | Iconography throughout the UI |
| **Formspree** | Backend-free AJAX contact form submissions |
| **Google Fonts (Space Grotesk, JetBrains Mono)** | Typography |

---

## 📁 Project Structure

```
Portfolio/
├── index.html          # Page content
├── css/style.css       # Styles
├── js/scene.js         # Three.js 3D background
├── js/main.js          # Interactions (nav, skill sphere, tilt, form)
├── assets/             # Optimized images
├── main.py             # Python utility script
├── RESUME.pdf          # Downloadable resume
├── CNAME               # Custom domain configuration
└── README.md           # You are here!
```

---

## 🚀 How to Run Locally

Getting this project up and running on your machine is simple — no build tools or package managers required!

1. **Clone the repository**

   ```bash
   git clone https://github.com/inayat-engineer/Portfolio.git
   ```

2. **Navigate into the project folder**

   ```bash
   cd Portfolio
   ```

3. **Start a local server** (the 3D scene uses ES modules, which browsers block on `file://`)

   ```bash
   python3 -m http.server 8000
   ```

   Then open http://localhost:8000 in your browser. No build step, no installs.

---

## 📸 Screenshots

<div align="center">

| Desktop View | Mobile View |
|---|---|
| ![Desktop](https://via.placeholder.com/600x350/0f172a/14b8a6?text=Desktop+Preview) | ![Mobile](https://via.placeholder.com/250x450/0f172a/14b8a6?text=Mobile+Preview) |

> 💡 *Replace the placeholder images above with actual screenshots of your portfolio.*

</div>

---

## 🗺️ Roadmap

- [x] Responsive dark-themed portfolio design
- [x] Scroll animations with AOS
- [x] AJAX contact form with Formspree
- [x] Downloadable resume
- [ ] Add a blog section
- [ ] Implement dark/light theme toggle
- [ ] Add project filtering by category
- [ ] Integrate Google Analytics

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! If you have ideas to improve this portfolio template, feel free to:

1. **Fork** this repository
2. **Create** a new branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add some amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

---

## 📫 Let's Connect

<div align="center">

I'm always open to interesting conversations, collaboration opportunities, or just a friendly hello! 👋

| Platform | Link                                                              |
|---|-------------------------------------------------------------------|
| 🧑‍💻 **GitHub** | [@inayat-engineer](https://github.com/inayat-engineer)            |
| 💼 **LinkedIn** | [Inayat Ali Shar](https://linkedin.com/in/inayat-engineer)           |
| 📧 **Email** | [inayatalishar.786@gmail.com](mailto:inayatalishar.786@gmail.com) |
| 🌐 **Portfolio** | [inayatshar.me](https://inayatshar.me)                            |

</div>

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">

**⭐ If you found this project helpful or inspiring, a star on this repo would mean the world! ⭐**

Made with ❤️ & lots of ☕ by **Inayat Ali **

© 2026 Inayat Ali . All rights reserved.

</div>
