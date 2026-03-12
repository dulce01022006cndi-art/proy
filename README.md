# Clean-Ka UPA — Sistema de Limpieza Escolar

## 📁 Archivos del proyecto

```
cleankaupa/
├── index.html       → Estructura principal de la app
├── styles.css       → Estilos (paleta tecnología azul)
├── app.js           → Lógica completa de la aplicación
├── sw.js            → Service Worker (offline + notificaciones push)
├── manifest.json    → Config PWA (para instalar como app)
├── icon-192.png     → Ícono 192×192 (reemplazar con logo real)
├── icon-512.png     → Ícono 512×512 (reemplazar con logo real)
└── README.md        → Este archivo
```

## 🚀 Instalación y uso

### Opción 1 — WebIntoApp (recomendado para APK)
1. Sube todos los archivos a un hosting (Netlify, Vercel, GitHub Pages)
2. Entra a https://www.webintoapp.com
3. Ingresa la URL de tu hosting
4. Configura nombre "Clean-Ka UPA" e ícono
5. Descarga el APK

### Opción 2 — Hosting gratuito con Netlify
1. Crea cuenta en netlify.com
2. Arrastra la carpeta `cleankaupa/` al panel de Netlify
3. Obtén URL automática (ej: cleankaupa.netlify.app)

### Opción 3 — GitHub Pages
1. Sube archivos a repositorio GitHub
2. Settings → Pages → Branch main
3. URL: usuario.github.io/cleankaupa

## 🔑 Cuentas de prueba

| Correo | Contraseña | Rol |
|--------|-----------|-----|
| admin@upatlautla.edu.mx | admin123 | Administrador |
| garcia@upatlautla.edu.mx | maestra1 | Maestro |
| limpieza@gmail.com | limpieza1 | Intendencia |
| juan@upatlautla.edu.mx | alumno1 | Alumno |

## 📋 Reglas de correo institucional
- **Maestros y Alumnos**: DEBEN usar `@upatlautla.edu.mx`
- **Intendencia**: Puede usar cualquier correo (gmail, hotmail, etc.)
- **Administrador**: Creado manualmente en el sistema

## 🔔 Notificaciones
- Se activan al primer login
- Aparecen como banner in-app y notificación nativa del sistema
- El teléfono vibra con patrón al recibir una
- **Intendencia**: Recibe notificaciones de TODOS los salones
- **Maestros**: Solo de los salones de su horario en el día actual
- **Alumnos**: Solo del salón de su grupo

## 📅 Horario docente
Los maestros configuran su horario en Perfil → "Mi horario de salones":
- Seleccionan el salón
- Marcan los días de la semana
- Definen hora de inicio y fin
- Recibirán notificaciones en tiempo real ese día

## 🌐 Uso offline
- La app funciona sin internet
- Los reportes y cambios se guardan localmente
- Al recuperar conexión, se sincronizan automáticamente

## 🛠 Para agregar íconos reales
Reemplaza `icon-192.png` e `icon-512.png` con el logo del gorrión.
Puedes generarlos en: https://realfavicongenerator.net
