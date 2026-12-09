import { definirRecurso, decimal, dinero, lista, texto, textoLargo } from '../../src/definicion/indice.js';

/**
 * Puesto: la plantilla por empresa de lo que se pacta con quien lo ocupa (`docs/modulos/diseno-planilla.md` §21.3).
 * El departamento (`departamentoId`), los conceptos por omisión, las reglas por tipo de pago, los avisos y los montos
 * con `planilla.montos.ver` se agregan a mano sobre lo generado. Genere su código con:
 *   npm run generar -- recurso planilla/puesto
 */
export const recurso = definirRecurso({
  modulo: 'planilla',
  entidad: 'Puesto',
  plural: 'Puestos',
  textos: { singular: 'puesto', plural: 'puestos' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'completa',
  seccion: 'administracion',
  icono: 'BriefcaseBusiness',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 80 }),
    descripcion: textoLargo(),
    actividad: lista(
      { agricola: 'Agrícola', no_agricola: 'No agrícola', exportadora_maquila: 'Exportadora o maquila' },
      { requerido: true, etiqueta: 'Actividad para el salario mínimo' },
    ),
    tipoDePago: lista(
      { sueldo: 'Sueldo', jornal: 'Jornal', destajo: 'Destajo', mixto: 'Jornal y destajo' },
      { requerido: true },
    ),
    periodicidad: lista(
      { mensual: 'Mensual', quincenal: 'Quincenal', catorcenal: 'Catorcenal', semanal: 'Semanal' },
      { requerido: true, etiqueta: 'Cada cuánto se paga' },
    ),
    salarioBase: dinero(),
    unidadDelSalario: lista({ mes: 'Mes', quincena: 'Quincena', semana: 'Semana', dia: 'Día', hora: 'Hora' }),
    jornada: lista({ diurna: 'Diurna', mixta: 'Mixta', nocturna: 'Nocturna', parcial: 'Parcial' }, { requerido: true }),
    horasSemanales: decimal({ decimales: 1 }),
    destinoDelCosto: lista(
      { administracion: 'Administración', ventas: 'Ventas', produccion: 'Producción' },
      { requerido: true },
    ),
    claseDeTrabajo: lista(
      { manual: 'Manual', intelectual: 'Intelectual', domestico: 'Doméstico' },
      { requerido: true },
    ),
    tipoDeContrato: lista(
      { indefinido: 'Indefinido', plazo_fijo: 'Plazo fijo', obra_determinada: 'Obra determinada (temporada)' },
      { requerido: true },
    ),
  },
});
