# Generación Seersolar

Herramienta personal para estimar la generación fotovoltaica en República Dominicana. Incluye entrada manual o biblioteca de paneles, ubicación por coordenadas de Google Maps o selección en el mapa, orientación por rumbos y flecha, mapa ampliado e informe PDF A4 horizontal con identidad SEER solar: resumen general y, cuando hay varias estructuras, una página adicional por estructura.

## Publicar gratis en Vercel

1. Crea una cuenta personal en [Vercel](https://vercel.com/signup) y elige **Hobby**, sin activar pruebas de Pro ni servicios de pago.
2. Pulsa **Add New → Project → Import Git Repository** y selecciona `tecnicoendisenoseersolar-arch/calculadora-de-generacion`.
3. Deja **Framework Preset: Next.js**, directorio raíz `./`, instalación `npm install` y compilación `npm run build`.
4. Para modo local no hacen falta variables. Para sincronización con Supabase configura las dos variables públicas de `.env.example` y aplica la migración indicada abajo. No se usa Vercel Blob. Pulsa **Deploy**.
5. Vercel proporciona un dominio `vercel.app`; no necesitas comprar un dominio. Los siguientes cambios en `main` se publicarán mediante la integración de GitHub.

[Vercel Hobby](https://vercel.com/docs/plans/hobby) está limitado a uso personal no comercial y tiene cuotas. La gratuidad depende de respetar sus términos y límites vigentes; esta aplicación no contrata servicios ni activa cargos. El código puede ejecutarse localmente si no deseas usar hosting.

La herramienta se usa sin formulario de registro. Con Supabase configurado se obtiene una sesión anónima automática que permite usar el espacio compartido.

## Espacio compartido y guardado automático

El propietario autorizó expresamente que cualquier visitante pueda ver los proyectos existentes, sus coordenadas y datos de cliente, consultar las fichas PDF y añadir, editar o archivar datos. No hay aislamiento por visitante en este espacio. Las filas conservan el identificador de quien las creó para las restricciones de inserción y las rutas de archivos, pero los proyectos, paneles, PDFs y borradores son compartidos.

- El formulario guarda un borrador en Supabase después de 900 ms sin cambios. Conserva campos incompletos, estructuras, coordenadas, paso actual y resultados anteriores.
- Al abrir la calculadora se recupera el último borrador compartido. Los trabajos pendientes también aparecen en **Mis proyectos → Trabajo en curso**.
- Cada cálculo válido se incorpora automáticamente a **Mis proyectos**. Recalcular el mismo proyecto actualiza sus resultados; **Nuevo proyecto** y **Duplicar** crean identificadores nuevos. **Guardar ahora** permite guardar sin esperar al intervalo automático.
- El indicador **Guardado en Supabase** aparece después de completar la escritura. Si falla la conexión, se muestra el error y se conserva automáticamente una copia pendiente en el navegador para reintentar. Esa copia local no equivale a haber guardado en la nube.
- Una revisión numérica evita que una pantalla desactualizada sobrescriba los cambios hechos desde otro equipo. Ante un conflicto se puede volver a cargar el borrador o guardar una copia independiente.
- Archivar un proyecto conserva sus datos y también archiva su borrador; los permisos de la aplicación no permiten borrado definitivo de proyectos, paneles o borradores.
- Los datos locales de versiones anteriores se incorporan automáticamente al conectar. La importación no reemplaza identificadores que ya existían, incluidos registros archivados.
- **Mi biblioteca → Opciones de datos** mantiene una exportación/importación adicional opcional. No es necesaria para continuar desde otro dispositivo: los datos compartidos se recuperan de Supabase.

Las 18 variantes iniciales de TW Solar, LESSO y LUXEN y sus PDFs están incluidas en el repositorio. Las fichas añadidas se guardan en un bucket de Supabase; cada PDF admite hasta 10 MB. Sin configuración de Supabase se conserva el modo local para desarrollo.

## Configuración de Supabase

Usa el proyecto dedicado a Seersolar y configura las variables públicas de `.env.example`: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. No se utiliza una clave secreta ni service_role en el navegador.

Aplica estas migraciones, en este orden:

1. `20261130_seersolar_private_workspace.sql` (estructura inicial).
2. `20261130_proposal_links.sql`.
3. `20261130_shared_workspace.sql` (convierte el espacio inicial en compartido y añade borradores con control de revisión).
4. `20261130_draft_archiving.sql`.

Activa **Authentication → Sign In / Providers → Allow anonymous sign-ins**. La interfaz no pide correo ni contraseña. RLS continúa habilitado; las políticas compartidas permiten a los visitantes autenticados automáticamente leer y modificar las tablas de esta herramienta. La subida de archivos exige la carpeta del visitante; la lectura de fichas está compartida y los enlaces de archivos siguen siendo temporales. Los enlaces de propuesta ofrecen una vista resumida y pueden revocarse.

No se han contratado servicios de pago. El uso depende de la disponibilidad y las cuotas de los planes gratuitos de Vercel y Supabase.

## Formulario visual

Tres pasos conservan los valores al avanzar o retroceder:

1. **Ubicación:** nombre, coordenadas juntas, puntos de referencia y mapa seleccionable/ampliable.
2. **Paneles y estructuras:** biblioteca o entrada manual, hasta cuatro planos independientes, cantidades, potencia y parámetros bifaciales; un esquema muestra el plano seleccionado.
3. **Posición y revisión:** rumbos, flecha editable en el mapa, deslizador de inclinación y dibujo lateral, ajustes avanzados y resumen de todos los planos.

En computadora se muestran campos y mapa en dos columnas; en móvil se apilan según el paso. La potencia y los dibujos responden inmediatamente, pero la generación se calcula solo al pulsar **Calcular generación**. El dibujo es un esquema orientativo, no un levantamiento del tejado ni un estudio de sombras.

## Propuestas y seguimiento

- En **Mis proyectos**, marca dos o tres propuestas; la primera es la referencia. La comparación distingue generación total y rendimiento por kWp, admite empates y se descarga como PNG de 1800 × 1080 píxeles.
- **Duplicar y modificar** conserva la configuración y el cliente, y vacía los registros reales de la copia. Tras calcular muestra la diferencia anual frente al proyecto original.
- Cliente, opción y consumo mensual promedio son opcionales. La relación generación/consumo es una equivalencia energética anual; no estima autoconsumo, ahorro ni autonomía.
- Los resultados destacan el mes de menor generación total y su promedio diario.
- En cada proyecto puedes guardar cliente, opción y registros mensuales de producción real. La diferencia se calcula contra la estimación histórica del mismo mes, sin atribuirla automáticamente a una avería.
- **Crear enlace** publica una instantánea de lectura con nombre del proyecto, potencia y generación anual, diaria y mensual. Excluye coordenadas, cliente, PDFs y producción real. El enlace funciona sin cuenta y permite descargar PNG/PDF. Vence a los 90 días; se pueden desactivar todos los enlaces de una propuesta desde sus detalles. Modificar el proyecto no modifica los enlaces ya publicados.
- La tabla de propuestas está incluida en el espacio compartido autorizado. La lectura pública usa únicamente una función SQL con token UUID aleatorio, búsqueda fija, sin listado público y con comprobación de vencimiento/revocación. Los avisos del asesor sobre usuarios anónimos y la función pública son esperados por este diseño; las restricciones de inserción y de las carpetas de subida siguen activas.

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

### Diagramas: generador unifilar y publicación

La Fase 2 añade sistemas eléctricos, strings por MPPT, paneles de la biblioteca o manuales, un inversor real por sistema, equipos compartidos y conexiones explícitas de potencia, control y tierra. Los modelos/potencias de panel disponibles en el proyecto de Generación se transfieren como referencias reutilizables; nunca se convierten automáticamente los planos este/oeste en strings. La potencia DC se obtiene de cantidades × potencia nominal, sin validar todavía límites eléctricos del fabricante.

El dibujo sigue las convenciones verticales del PDF `d2.pdf` aportado: extremos de strings, protecciones DC declaradas, inversor, protección AC declarada, tablero con relleno triangular, medidor y red. El cajetín es compacto y la leyenda usa la misma geometría que el dibujo. No se copiaron datos personales, firmas ni calibres del ejemplo. Los tipos red y cero permanecen en hojas independientes; los existentes EDENORTE llevan amarillo y texto. Un equipo compartido se representa una vez y sus conexiones usan referencias entre hojas, incluso entre modos distintos.

Hasta tres grupos de strings se dibujan por hoja, con continuación del mismo inversor para grupos adicionales. Hasta tres equipos AC de tipo tablero/medidor/red se integran en la primera hoja de cada modo; los demás equipos tienen hojas de detalle. PDF descarga todas las hojas; SVG descarga la hoja seleccionada. Los borradores vacíos y los formatos sin espacio legible no se exportan. Los circuitos complejos que exceden la capacidad de distribución generan advertencias y requieren reorganización manual; no hay editor CAD libre en esta fase.

Las conexiones se introducen desde/hasta equipos existentes. El servidor rechaza referencias inexistentes, duplicados y ciclos de potencia. Elegir inyección cero no añade equipos de control: deben definirse CT, punto de medición, controlador y sus enlaces. Esto documenta el mecanismo indicado por el usuario; no certifica su instalación ni la compatibilidad del fabricante. La salida AC se completa desde 31 variantes LIVOLTEK y criterios generales versionados; interruptor y conductor son propuestas preliminares por ampacidad. La captura manual se conserva como excepción. Los circuitos DC todavía requieren datos y revisión de ingeniería.

```sh
npm run diagrams:local
npm run diagrams:unifilar-examples
npm test
npm run test:diagrams:http
```

Las pruebas HTTP requieren el servidor local y los ejemplos generados. Los ejemplos y las capturas están en `../../outputs/diagramas-fase2`. No incluyen datos de clientes reales. Las instantáneas conservan todas las hojas y una representación pública congelada sin datos reservados. Las instantáneas históricas de la Fase 1 siguen siendo legibles.

La publicación utiliza el adaptador Supabase descrito abajo, con permisos verificados y guardado compartido. SQLite sigue disponible para pruebas aisladas. No hay aprobación/emisión oficial, dimensionamiento completo de circuitos, planos geográficos, exportación DXF ni edición libre. El objetivo de reducción de tiempo del 85 % todavía requiere pruebas reales con expedientes completos.

### Diagramas: Fase 1, revisión local

Esta entrega incorpora configuración documental versionada, marco y cajetín técnico, profesionales, responsables y dibujantes predeterminados, firmas PNG privadas/versionadas, borradores con control de revisión e instantáneas inmutables. Un mismo modelo geométrico produce vista previa SVG y PDF vectorial. Las plantillas separan red y cero, identifican los existentes EDENORTE con amarillo y texto, y conservan `SIN ESCALA` y la condición de borrador. Todavía no dibujan conexiones ni dimensionan conductores.

```sh
npm run diagrams:local
# http://127.0.0.1:3200/diagramas

# Crear una cuenta administrativa exclusivamente local; la contraseña se genera en consola:
npm run diagrams:admin -- correo@empresa.com

npm test
npm run test:diagrams:http
```

El comando local fija `DIAGRAMS_LOCAL_ONLY=1` y `NEXT_PUBLIC_LOCAL_WORKSPACE=1`, deja vacías las variables públicas de Supabase y escucha solo en 127.0.0.1. Mantiene un adaptador SQLite aislado para pruebas; nunca añadir estos indicadores a Vercel.

En producción, `/diagramas` y `/diagramas/configuracion` utilizan Supabase con el JWT de cada solicitud y la clave publicable existente; no requieren una clave `service_role`. La migración aditiva `supabase/migrations/20261201_diagrams_cloud.sql` habilita borradores compartidos, CAS transaccional, perfiles y recursos inmutables, firmas PNG privadas y separación de responsables. Solo una membresía asignada explícitamente a una cuenta no anónima permite administrar o firmar. El esquema no modifica Generación ni Baterías. Los recursos PNG se guardan en registros protegidos en Postgres; no se contrata almacenamiento adicional. Las capturas/versiones reservadas solo se consultan por responsables.

La propuesta anterior en `supabase/proposals` es únicamente histórica. No debe ejecutarse. Las cuentas SQLite, firmas de prueba, documentos y datos privados locales no se importan a producción. La cuenta identificada de SEERSOLAR creada previamente es la administradora documental inicial.

Los invitados preparan borradores y exportan la vista sin datos reservados. Las cuentas identificadas consultan esos datos. Solo administración modifica preferencias/profesionales; un firmante está vinculado a un profesional. Aplicar una firma requiere consentimiento para una revisión vigente. La fase 1 solo conserva muestras de revisión marcadas `NO EMITIDO`; no habilita aprobación o emisión definitiva. Las cuentas, documentos y firma de prueba son ficticios. El archivo de credenciales de revisión se guarda en `work`, excluido de Git y del paquete de entrega.

El enlace **Preparar documento** de cada proyecto transfiere nombre, coordenadas, cantidad de paneles y potencia mediante una referencia validada. No se infieren strings, inversores ni topología eléctrica de los planos físicos de Generación. Los archivos históricos conservan la configuración y los recursos usados al crearlos; adoptar una configuración nueva en un borrador es una acción explícita.

`scripts/check-diagrams.mjs` cubre 36 combinaciones de papel/orientación/tipo/tipografía, separación de hojas, permisos, concurrencia, versiones, SVG y PDF. `scripts/check-diagrams-http.mjs` verifica la API real con el servidor local activo y datos de revisión preparados mediante `scripts/seed-diagrams-review.mjs`. `npm run diagrams:examples` genera los ejemplos después de preparar esos datos. El selector de archivos automatizado no pudo completarse por un bloqueo de la herramienta; la subida/decodificación PNG y sus permisos se probaron por API.

Objetivo operativo pendiente: pasar de 20 a 3 minutos por expediente, una reducción del 85 %. No se declara logrado en la Fase 1. Se medirá posteriormente con expedientes completos, tiempos comparables, correcciones y revisión del ingeniero.

### Baterías y Autonomía — fase 1

Disponible en `/baterias`, de forma independiente o desde **Mis proyectos → Estudiar baterías**. El vínculo con generación conserva la referencia al proyecto; todavía no incorpora su energía solar al cálculo. Usa tres pasos: consumo constante, banco manual o cantidad mínima por energía, y resultados con curva de SOC e historial. Los borradores incompletos se guardan automáticamente en el espacio compartido de Supabase; no requieren iniciar sesión ni importar respaldos. Ante un conflicto entre equipos, se conserva el cambio local pendiente y se permite guardarlo como estudio nuevo. El historial es de solo lectura y cada cálculo conserva entradas, hipótesis y versión del motor.

El motor independiente `lib/storage/engine.ts` usa kW, kWh, horas y fracciones. La capacidad introducida siempre es **nominal**. SOC mínimo = máximo(reserva, 1 − DoD); capacidad efectiva = nominal × factor de capacidad. Potencia extraída de las celdas = (carga CA / eficiencia inversor + auxiliar CC) / eficiencia descarga. Autonomía = energía CC descargable / potencia extraída. La reserva y el DoD no se multiplican como descuentos independientes. El auxiliar corresponde a los terminales de CC, y se contabiliza una sola vez.

Caso de aceptación: 2 × 5.12 kWh, SOC inicial 100 %, reserva 20 %, DoD 80 %, capacidad efectiva 100 %, eficiencias 96 % y 93.75 %, carga 800 W, auxiliar 0 W: **7.3728 kWh CA y 9.216 h**. El objetivo automático se redondea hacia arriba por unidades completas. Los límites conocidos de potencia y respaldo pueden invalidar la configuración aunque sobre energía. Nunca se declara compatibilidad eléctrica: voltajes, corrientes, conexiones, BMS y protocolos requieren validación del fabricante.

Esta fase no simula recarga, sol, perfiles variables, temperatura ni efecto Peukert. No incluye biblioteca de baterías/inversores/electrodomésticos, comparación ni nuevas descargas de almacenamiento. Las fases siguientes incorporarán esas capacidades. Los valores iniciales son hipótesis editables, no especificaciones de un producto comercial.

Referencia sobre los límites de una capacidad constante: [Victron, capacidad y efecto Peukert](https://www.victronenergy.com/media/pg/BMV-700H/en/battery-capacity-and-peukert-exponent.html). La fase 1 es un balance energético idealizado con factores manuales, no una reproducción del modelo electroquímico de un fabricante.

Migración aditiva `supabase/migrations/20261201_storage_phase1.sql`: estudios, escenarios y cálculos inmutables. No cambia las tablas ni los resultados de generación. Mantiene el alcance compartido autorizado, RLS y atribución del creador; no concede borrado definitivo. La RPC de guardado verifica revisión para rechazar cambios obsoletos. Las pruebas incluyen balance energético, límites de SOC, unidades, dimensionamiento, potencias y persistencia. Se verificó también en una transacción revertida la lectura/edición entre dos usuarios, conflicto de revisión y prohibición de modificar o borrar el historial.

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
