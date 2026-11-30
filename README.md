# Generación Seersolar

Herramienta personal para estimar la generación fotovoltaica en República Dominicana. Incluye entrada manual o biblioteca de paneles, ubicación por coordenadas de Google Maps o selección en el mapa, orientación por rumbos y flecha, mapa ampliado e informe PDF A4 horizontal con identidad SEER solar: resumen general y, cuando hay varias estructuras, una página adicional por estructura.

## Publicar gratis en Vercel

1. Crea una cuenta personal en [Vercel](https://vercel.com/signup) y elige **Hobby**, sin activar pruebas de Pro ni servicios de pago.
2. Pulsa **Add New → Project → Import Git Repository** y selecciona `tecnicoendisenoseersolar-arch/calculadora-de-generacion`.
3. Deja **Framework Preset: Next.js**, directorio raíz `./`, instalación `npm install` y compilación `npm run build`.
4. Para modo local no hacen falta variables. Para sincronización con Supabase configura las dos variables públicas de `.env.example` y aplica la migración indicada abajo. No se usa Vercel Blob. Pulsa **Deploy**.
5. Vercel proporciona un dominio `vercel.app`; no necesitas comprar un dominio. Los siguientes cambios en `main` se publicarán mediante la integración de GitHub.

[Vercel Hobby](https://vercel.com/docs/plans/hobby) está limitado a uso personal no comercial y tiene cuotas. La gratuidad depende de respetar sus términos y límites vigentes; esta aplicación no contrata servicios ni activa cargos. El código puede ejecutarse localmente si no deseas usar hosting.

La calculadora, la biblioteca y los proyectos se usan sin registro ni formulario de acceso. Con Supabase configurado se crea automáticamente un espacio anónimo privado para este navegador. Si no está disponible al entrar, se utiliza el almacenamiento local. El repositorio también contiene las tres fichas iniciales proporcionadas y el logotipo.

## Dónde quedan los datos

- **Paneles iniciales:** 18 variantes de TW Solar, LESSO y LUXEN, incluidas en el código y sus tres PDFs en `public/datasheets`.
- **Paneles personales y fichas en modo local:** IndexedDB del navegador. Con acceso automático a Supabase se guardan en el bucket privado. Cada PDF admite hasta 10 MB; la capacidad total depende del navegador y del disco.
- **Proyectos:** hasta 50 visibles por espacio; localStorage en modo local o Postgres en la nube.
- **Respaldo:** en **Mi biblioteca → Descargar respaldo** se exportan paneles personales, PDFs y proyectos. **Restaurar respaldo** los incorpora en otro navegador. Conserva estos archivos en un lugar seguro; contienen los datos de tus instalaciones.

Los datos no se sincronizan automáticamente entre computadoras o teléfonos. Borrar los datos del sitio, usar navegación privada o cambiar de dirección (por ejemplo del sitio anterior a Vercel) puede dejar esta biblioteca vacía. Descarga un respaldo antes de cambiar de dispositivo o borrar datos. La biblioteca privada alojada en el sitio anterior de ChatGPT no se migra automáticamente a esta versión.

## Supabase: espacio privado en la nube

La integración usa Supabase Auth, Postgres y Storage privado. Sin variables de entorno, conserva el modo local. Nunca se configura una clave service_role o secreta en el navegador.

1. Usa un proyecto **Free** dedicado a Seersolar. Aplica `supabase/migrations/20261130_seersolar_private_workspace.sql` desde SQL Editor o mediante las migraciones de Supabase. La migración crea dos tablas y un bucket privado nuevos.
2. En Vercel configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con el URL y la clave **publishable** del proyecto. Vuelve a desplegar para que Next.js incorpore las variables al cliente.
3. En Supabase → Authentication → Sign In / Providers activa **Allow anonymous sign-ins** y guarda. No hace falta crear usuarios con correo ni contraseñas.
4. Aplica también `supabase/migrations/20261130_proposal_links.sql` para habilitar propuestas compartidas de solo lectura.
5. En **Mi biblioteca → Copiar mis datos locales a la nube**, copia los paneles, PDFs y proyectos guardados en este navegador. La copia local se conserva. Repetir la copia no reemplaza registros existentes en la nube, incluidos los archivados.

Los datos nuevos se guardan en el espacio activo: nube con acceso anónimo automático, navegador si la nube no estaba disponible al entrar. Una sesión previa con correo se conserva, pero no se muestra un formulario para entrar o salir. El acceso anónimo está vinculado al almacenamiento de este navegador: cambiar de equipo o borrar sus datos no recupera el mismo espacio. Para trasladarlo usa un respaldo. Los datos locales anteriores se copian con el botón de Mi biblioteca. No hay sincronización offline. Los proyectos son nuevas instantáneas, hasta 50 visibles por espacio. Los registros en la nube se archivan sin borrado definitivo desde la interfaz; sus PDFs se conservan y siguen consumiendo almacenamiento.

Las políticas **RLS** comparan el usuario autenticado con `owner_id`. Los PDFs usan rutas `usuario/panel.pdf` en un bucket privado y enlaces de lectura de una hora. Suben directamente a Supabase, sin pasar por funciones de Vercel. Los respaldos incluyen el espacio activo. Un error de conexión no cambia una sesión activa al modo local silenciosamente.

Según su [plan Free](https://supabase.com/pricing), ofrece 500 MB de base de datos y 1 GB de archivos. Los proyectos gratuitos pueden [pausarse después de una semana de inactividad](https://supabase.com/docs/guides/platform/free-project-pausing). No hace falta activar un plan de pago para empezar, pero hay que respetar los límites y mantener respaldos propios. Tarifas y condiciones consultadas el 30 de noviembre de 2026.

## Propuestas y seguimiento

- En **Mis proyectos**, marca dos o tres propuestas; la primera es la referencia. La comparación distingue generación total y rendimiento por kWp, admite empates y se descarga como PNG de 1800 × 1080 píxeles.
- **Duplicar y modificar** conserva la configuración y el cliente, y vacía los registros reales de la copia. Tras calcular muestra la diferencia anual frente al proyecto original.
- Cliente, opción y consumo mensual promedio son opcionales. La relación generación/consumo es una equivalencia energética anual; no estima autoconsumo, ahorro ni autonomía.
- Los resultados destacan el mes de menor generación total y su promedio diario.
- En cada proyecto puedes guardar cliente, opción y registros mensuales de producción real. La diferencia se calcula contra la estimación histórica del mismo mes, sin atribuirla automáticamente a una avería.
- **Crear enlace** publica una instantánea de lectura con nombre del proyecto, potencia y generación anual, diaria y mensual. Excluye coordenadas, cliente, PDFs y producción real. El enlace funciona sin cuenta y permite descargar PNG/PDF. Vence a los 90 días; se pueden desactivar todos los enlaces de una propuesta desde sus detalles. Modificar el proyecto no modifica los enlaces ya publicados.
- La tabla de propuestas mantiene RLS por propietario. La lectura pública usa únicamente una función SQL con token UUID aleatorio, búsqueda fija, sin listado público y con comprobación de vencimiento/revocación. Los avisos del asesor sobre usuarios anónimos y la función pública son esperados por este diseño; las políticas de propietario siguen activas.

## Cálculos y fuentes

### Varios planos en un proyecto

En **Paneles solares → Estructura este / oeste** se crean dos planos orientados a 90° y 270°. Cada plano mantiene su propia cantidad de paneles: revisa las cantidades para no duplicar la instalación. Puedes añadir hasta cuatro planos, con modelos de panel, potencias, inclinaciones, pérdidas y parámetros bifaciales independientes. La ubicación es común al proyecto. La flecha del mapa corresponde al plano que estás editando.

PVGIS calcula cada plano por separado; el resultado total suma las energías mensuales y anuales. No se promedian las orientaciones. El rendimiento específico total usa la potencia instalada sumada. La desviación interanual conjunta no se muestra porque no se conoce la covarianza entre planos. La tabla por plano, el CSV, el PDF, los proyectos y los respaldos conservan el desglose. Los proyectos antiguos de un solo plano siguen abriendo.

El gráfico y el informe usan azul `#4688BF` para meses normales, azul oscuro `#051D97` para todos los meses empatados en el máximo y amarillo `#F7C738` para los empatados en el mínimo. Si todos los meses son iguales, todos permanecen azules. La leyenda y los valores dan significado a los colores.

El servidor consulta PVGIS y valida los resultados antes de mostrarlos. Los parámetros del modelo y la base de radiación se definen en `lib/solar.ts`; la respuesta conserva versión, periodo, base y fecha del cálculo. La ubicación se envía a PVGIS para el cálculo; el mapa carga teselas de Esri u OpenStreetMap. Se requiere conexión a Internet y disponibilidad de esos servicios.

El PDF se genera en el navegador con jsPDF, fuentes Ubuntu locales y una imagen cuadrada del lugar con punto de ubicación. Incluye orientación, inclinación, potencia instalada, pérdidas adicionales, promedios diario/mensual, generación anual, gráfico y tabla de los doce meses. La primera página conserva el resumen de toda la instalación; si hay varias estructuras, las siguientes muestran esos mismos datos para cada estructura individual. Con una sola estructura sigue siendo una hoja. No requiere impresora, servicios de PDF ni APIs pagadas.

El botón **Descargar PNG** exporta una página del mismo informe horizontal como imagen de **3508 × 2480 píxeles**, con fondo blanco. Cuando hay varias estructuras, un selector permite descargar el resumen general o el detalle de una estructura. PDF.js renderiza la página elegida del PDF generado, conservando mapa, identidad, colores y datos. El PNG no tiene enlaces interactivos. Se prepara localmente en el navegador y no requiere Supabase ni un servicio de conversión externo.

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
