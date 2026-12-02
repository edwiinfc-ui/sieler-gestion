// Plantillas para crear dashboards con un clic
const kpi = (titulo, fuenteId, metricas, extra = {}) => ({ tipo: 'kpi', titulo, fuenteId, metricas, ancho: 3, alto: 's', ...extra })
const C = [{ agg: 'contar', nombre: 'Cantidad' }]

export const PLANTILLAS = {
  operacion: {
    nombre: 'Operación', descripcion: 'Servicios y proyectos: volumen, estado, técnicos y tiempos.',
    widgets: [
      { tipo: 'filtroFecha', titulo: '', fuenteId: 'base:servicios', campo: 'Fecha', ancho: 12 },
      kpi('Servicios', 'base:servicios', C),
      kpi('Finalizados', 'base:servicios', C, { filtros: [{ campo: 'Estado', op: '=', valor: 'Finalizado' }] }),
      kpi('Pendientes', 'base:servicios', C, { filtros: [{ campo: 'Estado', op: 'en', valor: 'Pendiente;Programado;Aguardando materiales;En ejecución' }] }),
      kpi('Duración promedio (h)', 'base:servicios', [{ agg: 'promedio', campo: 'Duración (h)', nombre: 'Horas' }], { decimales: 1 }),
      { tipo: 'apiladas', titulo: 'Servicios por mes y estado', fuenteId: 'base:servicios', dimension: 'Fecha', granularidad: 'mes', serie: 'Estado', metricas: C, ancho: 8, alto: 'm' },
      { tipo: 'dona', titulo: 'Servicios por tipo', fuenteId: 'base:servicios', dimension: 'Tipo', metricas: C, ancho: 4, alto: 'm' },
      { tipo: 'barrasH', titulo: 'Servicios finalizados por técnico', fuenteId: 'base:servicios', dimension: 'Técnico', metricas: C, filtros: [{ campo: 'Estado', op: '=', valor: 'Finalizado' }], ancho: 6, alto: 'm' },
      { tipo: 'tabla', titulo: 'Proyectos activos', fuenteId: 'base:proyectos', dimension: 'Proyecto', metricas: [{ agg: 'suma', campo: 'Servicios', nombre: 'Servicios' }, { agg: 'max', campo: 'Días de atraso', nombre: 'Días de atraso' }], filtros: [{ campo: 'Estado', op: 'en', valor: 'Planificación;Aguardando materiales;En ejecución;Pausado' }], ancho: 6, alto: 'm' },
    ],
  },
  inventario: {
    nombre: 'Inventario', descripcion: 'Valor del stock, materiales críticos y consumo.',
    widgets: [
      kpi('Valor del inventario', 'base:materiales', [{ agg: 'suma', campo: 'Valor en stock', nombre: 'Valor' }], { formato: 'moneda' }),
      kpi('Materiales', 'base:materiales', C),
      kpi('Críticos o agotados', 'base:materiales', C, { filtros: [{ campo: 'Nivel de stock', op: 'en', valor: 'Crítico;Agotado' }] }),
      kpi('Salidas del mes', 'base:movimientos', [{ agg: 'suma', campo: 'Valor', nombre: 'Valor' }], { formato: 'moneda', filtros: [{ campo: 'Tipo', op: '=', valor: 'Salida' }, { campo: 'Fecha', op: 'estemes' }] }),
      { tipo: 'barras', titulo: 'Valor de stock por línea de servicio', fuenteId: 'base:materiales', dimension: 'Categoría', metricas: [{ agg: 'suma', campo: 'Valor en stock', nombre: 'Valor' }], formato: 'moneda', ancho: 6, alto: 'm' },
      { tipo: 'lineas', titulo: 'Consumo de materiales por mes', fuenteId: 'base:movimientos', dimension: 'Fecha', granularidad: 'mes', serie: 'Tipo', metricas: [{ agg: 'suma', campo: 'Valor', nombre: 'Valor' }], formato: 'moneda', ancho: 6, alto: 'm' },
      { tipo: 'tabla', titulo: 'Materiales a reponer', fuenteId: 'base:materiales', dimension: 'Material', metricas: [{ agg: 'suma', campo: 'Disponible', nombre: 'Disponible' }, { agg: 'suma', campo: 'Existencia mínima', nombre: 'Mínimo' }], filtros: [{ campo: 'Nivel de stock', op: '!=', valor: 'Normal' }], orden: { por: 'valor', dir: 'asc' }, ancho: 12, alto: 'm' },
    ],
  },
  comercial: {
    nombre: 'Comercial', descripcion: 'Facturación, cobranza y clientes.', roles: ['Administrador', 'Gestor'],
    widgets: [
      { tipo: 'filtroFecha', fuenteId: 'base:comprobantes', campo: 'Fecha de emisión', ancho: 8 },
      { tipo: 'filtro', fuenteId: 'base:comprobantes', campo: 'Estado', ancho: 4 },
      kpi('Facturado', 'base:comprobantes', [{ agg: 'suma', campo: 'Importe total', nombre: 'Total' }], { formato: 'moneda' }),
      kpi('Cobrado', 'base:comprobantes', [{ agg: 'suma', campo: 'Importe total', nombre: 'Cobrado' }], { formato: 'moneda', filtros: [{ campo: 'Estado', op: '=', valor: 'Cobrada' }] }),
      kpi('Ticket promedio', 'base:comprobantes', [{ agg: 'formula', formula: '[Total] / [Comprobantes]', nombre: 'Promedio' }, { agg: 'suma', campo: 'Importe total', nombre: 'Total' }, { agg: 'contar', nombre: 'Comprobantes' }], { formato: 'moneda' }),
      { tipo: 'medidor', titulo: 'Facturación del mes vs meta', fuenteId: 'base:comprobantes', metricas: [{ agg: 'suma', campo: 'Importe total', nombre: 'Total' }], filtros: [{ campo: 'Fecha de emisión', op: 'estemes' }], formato: 'moneda', meta: 10000000, ancho: 3, alto: 's' },
      { tipo: 'barras', titulo: 'Facturación por mes', fuenteId: 'base:comprobantes', dimension: 'Fecha de emisión', granularidad: 'mes', metricas: [{ agg: 'suma', campo: 'Importe total', nombre: 'Total' }], formato: 'moneda', ancho: 8, alto: 'm' },
      { tipo: 'dona', titulo: 'Por condición de venta', fuenteId: 'base:comprobantes', dimension: 'Condición de venta', metricas: [{ agg: 'suma', campo: 'Importe total', nombre: 'Total' }], formato: 'moneda', ancho: 4, alto: 'm' },
      { tipo: 'dinamica', titulo: 'Clientes por mes', fuenteId: 'base:comprobantes', dimension: 'Cliente', serie: 'Fecha de emisión', granularidadSerie: 'mes', metricas: [{ agg: 'suma', campo: 'Importe total', nombre: 'Total' }], formato: 'moneda', limite: 15, ancho: 12, alto: 'l' },
    ],
  },
}
