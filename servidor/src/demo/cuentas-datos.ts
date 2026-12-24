import { nitDeDemo, personaDeDemo } from './identidades.js';
import { AUXILIAR_DE_LA_OFICINA, CAJERA, CAPORAL, OFICINA_DE_LA_FINCA } from './permisos-de-roles.js';

/** La sección fiscal de una empresa, como la manda el formulario de Empresas. */
export interface FiscalDeDemo {
  tipoDePersona: 'individual' | 'juridica';
  regimenIva: 'general' | 'pequeno_contribuyente';
  regimenIsr: 'utilidades' | 'opcional_simplificado' | null;
  esAgenteDeRetencionIsr: boolean;
}

export interface EmpresaDeDemo {
  nombre: string;
  nit: string;
  direccion: string;
  fiscal: FiscalDeDemo;
}

export interface UsuarioDeDemo {
  usuario: string;
  nombres: string;
  apellidos: string;
}

export interface EmpleadoDeDemo extends UsuarioDeDemo {
  rol: string;
  /** Posiciones en `empresas` a las que entra. */
  empresas: number[];
}

export interface RolDeDemo {
  nombre: string;
  descripcion: string;
  permisos: string[];
}

export interface CuentaDeDemo {
  nombre: string;
  modulos: string[];
  /** La primera se crea con la cuenta. */
  empresas: [EmpresaDeDemo, ...EmpresaDeDemo[]];
  propietario: UsuarioDeDemo;
  roles: RolDeDemo[];
  empleados: EmpleadoDeDemo[];
}

const persona = (usuario: string, n: number): UsuarioDeDemo => ({ usuario, ...personaDeDemo(n) });
const CHIQUIMULA = 'Chiquimula, Chiquimula';

const GENERAL_OPCIONAL: FiscalDeDemo = {
  tipoDePersona: 'juridica',
  regimenIva: 'general',
  regimenIsr: 'opcional_simplificado',
  esAgenteDeRetencionIsr: true,
};
const PEQUENO: FiscalDeDemo = {
  tipoDePersona: 'individual',
  regimenIva: 'pequeno_contribuyente',
  regimenIsr: null,
  esAgenteDeRetencionIsr: false,
};

const FINCA: CuentaDeDemo = {
  nombre: 'Finca Las Tres Ceibas (ejemplo)',
  modulos: [
    'terceros',
    'parcelas',
    'inventarios',
    'cultivos',
    'planilla',
    'bancos',
    'libro-de-compras',
    'cuentas-por-pagar',
    'cuentas-por-cobrar',
  ],
  empresas: [
    { nombre: 'Finca Las Tres Ceibas (ejemplo)', nit: nitDeDemo(1), direccion: 'Zacapa, Zacapa', fiscal: PEQUENO },
  ],
  propietario: persona('fincaduena', 0),
  roles: [
    { nombre: 'Oficina', descripcion: 'Compras, pagos, ventas, cobros y planilla.', permisos: OFICINA_DE_LA_FINCA },
    { nombre: 'Caporal', descripcion: 'El día de la cuadrilla, sin ver montos.', permisos: CAPORAL },
  ],
  empleados: [
    { ...persona('fincaoficina', 1), rol: 'Oficina', empresas: [0] },
    { ...persona('fincacaporal', 3), rol: 'Caporal', empresas: [0] },
  ],
};

const COMERCIO: CuentaDeDemo = {
  nombre: 'Ferretería La Vereda (ejemplo)',
  modulos: [
    'terceros',
    'inventarios',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
    'cuentas-por-pagar',
    'bancos',
  ],
  empresas: [
    { nombre: 'Ferretería La Vereda (ejemplo)', nit: nitDeDemo(2), direccion: CHIQUIMULA, fiscal: GENERAL_OPCIONAL },
  ],
  propietario: persona('tiendadueno', 5),
  roles: [{ nombre: 'Cajera', descripcion: 'El mostrador y su caja.', permisos: CAJERA }],
  empleados: [{ ...persona('tiendacajera', 4), rol: 'Cajera', empresas: [0] }],
};

const OFICINA: CuentaDeDemo = {
  nombre: 'Contaduría El Tamarindo (ejemplo)',
  modulos: [
    'terceros',
    'contabilidad',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-pagar',
    'bancos',
    'planilla',
  ],
  empresas: [
    {
      nombre: 'Mantenimientos Jocotal, S.A. (ejemplo)',
      nit: nitDeDemo(3),
      direccion: CHIQUIMULA,
      fiscal: GENERAL_OPCIONAL,
    },
    {
      nombre: 'Servicios Llovizna, S.A. (ejemplo)',
      nit: nitDeDemo(4),
      direccion: CHIQUIMULA,
      fiscal: { ...GENERAL_OPCIONAL, regimenIsr: 'utilidades' },
    },
    { nombre: 'Librería Madrugada (ejemplo)', nit: nitDeDemo(5), direccion: CHIQUIMULA, fiscal: PEQUENO },
  ],
  propietario: persona('oficinacontadora', 6),
  roles: [{ nombre: 'Auxiliar', descripcion: 'Compras, ventas, Bancos y planilla.', permisos: AUXILIAR_DE_LA_OFICINA }],
  empleados: [
    { ...persona('oficinaauxiliar', 7), rol: 'Auxiliar', empresas: [0, 2] },
    // En Llovizna (B) hay quien ayude a la contadora: cada quien entra solo a lo suyo.
    { ...persona('oficinaayudante', 8), rol: 'Auxiliar', empresas: [1] },
  ],
};

export const CUENTAS_DE_DEMO: readonly CuentaDeDemo[] = [FINCA, COMERCIO, OFICINA];
export const NOMBRES_DE_CUENTAS_DE_DEMO = CUENTAS_DE_DEMO.map(({ nombre }) => nombre);
