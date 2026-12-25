import type { RolDeEnlace } from '../servicios/enlaces.api';

/** Un rol de enlace de prueba con lo mínimo. */
export const rolDePrueba = (clave: string, propios: Partial<RolDeEnlace> = {}): RolDeEnlace => ({
  rol: clave,
  nombre: clave,
  modulos: ['bancos'],
  grupo: { clave: 'bancos', nombre: 'Cuentas del banco' },
  admiteLlave: false,
  nombreDeLlave: null,
  esDeAuxiliar: false,
  opcional: false,
  generalObligatoria: false,
  segunOperacion: false,
  haceFalta: true,
  seUsaCuando: 'registra una compra.',
  soloRubros: null,
  soloIngresos: false,
  sinIngresos: false,
  llaveObligatoria: false,
  cuentasPorLlave: null,
  enlaces: [],
  ...propios,
});
