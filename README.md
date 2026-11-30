# Generación Seersolar

Herramienta personal para estimar la generación fotovoltaica en República Dominicana. Incluye entrada manual o biblioteca de paneles, ubicación por coordenadas de Google Maps o selección en el mapa, orientación por rumbos y flecha, mapa ampliado e informe PDF de una hoja A4 horizontal con identidad SEER solar.

## Publicar gratis en Vercel

1. Crea una cuenta personal en [Vercel](https://vercel.com/signup) y elige **Hobby**, sin activar pruebas de Pro ni servicios de pago.
2. Pulsa **Add New → Project → Import Git Repository** y selecciona `tecnicoendisenoseersolar-arch/calculadora-de-generacion`.
3. Deja **Framework Preset: Next.js**, directorio raíz `./`, instalación `npm install` y compilación `npm run build`.
4. No hacen falta variables de entorno, claves API, base de datos externa ni Vercel Blob. Pulsa **Deploy**.
5. Vercel proporciona un dominio `vercel.app`; no necesitas comprar un dominio. Los siguientes cambios en `main` se publicarán mediante la integración de GitHub.

[Vercel Hobby](https://vercel.com/docs/plans/hobby) está limitado a uso personal no comercial y tiene cuotas. La gratuidad depende de respetar sus términos y límites vigentes; esta aplicación no contrata servicios ni activa cargos. El código puede ejecutarse localmente si no deseas usar hosting.

La aplicación publicada no incluye inicio de sesión: cualquier persona que conozca su dirección puede abrir la calculadora y consultar las 18 fichas iniciales. Tus proyectos, nuevas fichas y PDFs personales permanecen en tu navegador. El repositorio también contiene las tres fichas iniciales proporcionadas y el logotipo.

## Dónde quedan los datos

- **Paneles iniciales:** 18 variantes de TW Solar, LESSO y LUXEN, incluidas en el código y sus tres PDFs en `public/datasheets`.
- **Paneles personales y fichas:** IndexedDB del navegador, sin servidor de almacenamiento ni cuotas contratadas. Cada PDF admite hasta 10 MB; la capacidad total depende del navegador y del disco.
- **Proyectos:** hasta 50 en localStorage del navegador.
- **Respaldo:** en **Mi biblioteca → Descargar respaldo** se exportan paneles personales, PDFs y proyectos. **Restaurar respaldo** los incorpora en otro navegador. Conserva estos archivos en un lugar seguro; contienen los datos de tus instalaciones.

Los datos no se sincronizan automáticamente entre computadoras o teléfonos. Borrar los datos del sitio, usar navegación privada o cambiar de dirección (por ejemplo del sitio anterior a Vercel) puede dejar esta biblioteca vacía. Descarga un respaldo antes de cambiar de dispositivo o borrar datos. La biblioteca privada alojada en el sitio anterior de ChatGPT no se migra automáticamente a esta versión.

## Base de datos en la nube, si después la necesitas

Para esta primera versión no necesitas crear ninguna cuenta de base de datos. Si más adelante quieres sincronización automática, la opción propuesta es **Supabase Free** con autenticación, Postgres y un contenedor privado para PDFs, protegidos por políticas de acceso por usuario. Esa integración todavía no está implementada; no basta con añadir claves de Supabase a Vercel.

Según su [plan Free](https://supabase.com/pricing), ofrece 500 MB de base de datos y 1 GB de archivos. Los proyectos gratuitos pueden [pausarse después de una semana de inactividad](https://supabase.com/docs/guides/platform/free-project-pausing). No hace falta activar un plan de pago para empezar, pero hay que respetar los límites y mantener respaldos propios. Tarifas y condiciones consultadas el 30 de noviembre de 2026.

## Cálculos y fuentes

### Varios planos en un proyecto

En **Paneles solares → Estructura este / oeste** se crean dos planos orientados a 90° y 270°. Cada plano mantiene su propia cantidad de paneles: revisa las cantidades para no duplicar la instalación. Puedes añadir hasta cuatro planos, con modelos de panel, potencias, inclinaciones, pérdidas y parámetros bifaciales independientes. La ubicación es común al proyecto. La flecha del mapa corresponde al plano que estás editando.

PVGIS calcula cada plano por separado; el resultado total suma las energías mensuales y anuales. No se promedian las orientaciones. El rendimiento específico total usa la potencia instalada sumada. La desviación interanual conjunta no se muestra porque no se conoce la covarianza entre planos. La tabla por plano, el CSV, el PDF, los proyectos y los respaldos conservan el desglose. Los proyectos antiguos de un solo plano siguen abriendo.

El gráfico y el informe usan azul `#4688BF` para meses normales, azul oscuro `#051D97` para todos los meses empatados en el máximo y amarillo `#F7C738` para los empatados en el mínimo. Si todos los meses son iguales, todos permanecen azules. La leyenda y los valores dan significado a los colores.

El servidor consulta PVGIS y valida los resultados antes de mostrarlos. Los parámetros del modelo y la base de radiación se definen en `lib/solar.ts`; la respuesta conserva versión, periodo, base y fecha del cálculo. La ubicación se envía a PVGIS para el cálculo; el mapa carga teselas de Esri u OpenStreetMap. Se requiere conexión a Internet y disponibilidad de esos servicios.

El PDF se genera en el navegador con jsPDF, fuentes Ubuntu locales y una imagen cuadrada del lugar con punto de ubicación. Incluye orientación, inclinación, potencia instalada, pérdidas adicionales, promedios diario/mensual, generación anual, gráfico y tabla de los doce meses. No requiere impresora, servicios de PDF ni APIs pagadas.

La estimación representa producción fotovoltaica, no energía efectivamente entregada a cargas, exportada a red o almacenada en baterías. No simula autonomía, despacho híbrido, cortes, sombras cercanas/entre filas ni recorte específico del inversor. El modelo térmico es genérico: los coeficientes eléctricos y térmicos de las fichas se guardan como referencia y no sustituyen automáticamente los de PVGIS. No se garantiza la producción real.

Los paneles bifaciales usan parámetros específicos editables. El factor de bifacialidad de las fichas iniciales no está confirmado; el 70 % es un supuesto visible y editable, no un dato atribuido al fabricante. No se suman las ganancias comerciales de 5/15/25 % a la potencia STC.

## Desarrollo local

Requiere Node.js 22.13 o superior (recomendado Node 24).

```sh
npm ci
npm run dev
```

Abre `http://127.0.0.1:3100`. Para comprobar la versión de producción:

```sh
npm test
npm run build
npm start
```

Las pruebas comprueban coordenadas, proyección del mapa, orientación, validación de paneles, potencia y coherencia de resultados solares. La biblioteca y el PDF se verifican también desde la interfaz.

## Identidad y componentes

Colores SEER solar: azul `#051D97`, azul claro `#4688BF`, naranja `#FFA300`, amarillo `#F7C738` y gris `#929497`. Manrope para títulos y cifras, e Inter para texto de la interfaz, alojadas localmente con sus licencias OFL en `public/fonts`. El PDF conserva Ubuntu y el formato A4 horizontal aprobado. Interfaz responsive con foco visible, controles de teclado y respeto a la preferencia de movimiento reducido.

Next.js y React; iconos Lucide; pdfjs-dist para lectura asistida de fichas; jsPDF para informes. Las dependencias conservan sus propias licencias. El logotipo y las fichas técnicas pertenecen a sus titulares.
