import { randomUUID } from 'node:crypto';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { AgregarRenglon } from '../aplicacion/casos-uso/renglones/agregar-renglon.js';
import { AprobarPresupuesto } from '../aplicacion/casos-uso/presupuestos/aprobar-presupuesto.js';
import { CrearPresupuesto } from '../aplicacion/casos-uso/presupuestos/crear-presupuesto.js';
import type { SolicitudDeRenglon } from '../aplicacion/dto/presupuesto.dto.js';
import { Rubro, type DatosDeRubro } from '../dominio/rubro.js';
import { ModulosDeLaCuentaDePrueba } from './dobles-de-origenes.js';
import { PresupuestosEnMemoria } from './dobles-de-presupuestos.js';
import { RubrosEnMemoria } from './dobles-de-rubros.js';

type Operador = ReturnType<typeof operadorDePrueba>;

function dependenciasEnMemoria() {
  const rubros = new RubrosEnMemoria();
  const memoria = new PresupuestosEnMemoria(rubros);
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: memoria,
    renglones: memoria,
    consultas: memoria,
    auditoria,
    rubros,
    modulosActivos: new ModulosDeLaCuentaDePrueba(['libro-de-compras']),
    ahora: () => new Date('2026-04-20T12:00:00Z'),
    exigirMotivo: async () => false,
  };
  return { rubros, memoria, auditoria, dependencias };
}

async function nuevoRubro(rubros: RubrosEnMemoria, operador: Operador, datos: Partial<DatosDeRubro>) {
  const nuevo = Rubro.crear(Identificador.desde(operador.empresaId), {
    ...{ nombre: `Rubro ${randomUUID()}`, grupo: null, orden: 1, mide: 'gasto', activo: true },
    ...{ mueveDinero: true, pagaIva: true },
    ...datos,
  });
  await rubros.agregar(nuevo);
  return nuevo.id.valor;
}

/** Los datos de un renglón de Q1,000 en junio, con lo que cambie la prueba. */
const renglonDePrueba = (rubroId: string, cambios: Partial<SolicitudDeRenglon>): SolicitudDeRenglon => ({
  ...{ rubroId, mes: '2026-06-01', descripcion: null, mesesParaPagar: 0 },
  ...{ cantidad: null, costoUnitario: null, monto: '1000.00' },
  ...cambios,
});

/** Los dobles de un presupuesto y lo mínimo para dejarlo aprobado, para probar lo que se hace después. */
export function escenarioDeCasos() {
  const operador = operadorDePrueba();
  const { rubros, memoria, auditoria, dependencias } = dependenciasEnMemoria();
  const rubro = (datos: Partial<DatosDeRubro> = {}) => nuevoRubro(rubros, operador, datos);
  const agregar = (presupuestoId: string, rubroId: string, cambios: Partial<SolicitudDeRenglon> = {}) =>
    new AgregarRenglon(dependencias).ejecutar(operador, {
      presupuestoId,
      solicitud: renglonDePrueba(rubroId, cambios),
    });
  const datos = { nombre: 'Siembra', mesInicial: '2026-05-01', meses: 6 };
  const crear = () => new CrearPresupuesto(dependencias).ejecutar(operador, datos);
  const aprobar = (presupuestoId: string) => new AprobarPresupuesto(dependencias).ejecutar(operador, { presupuestoId });

  return { operador, rubros, memoria, auditoria, dependencias, rubro, agregar, crear, aprobar };
}
