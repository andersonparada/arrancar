import type { SesionesDeDemo } from './cliente.js';
import type { CuentaDeDemo } from './cuentas-datos.js';
import { enPaso } from './paso.js';

interface Sesion {
  roles: string[];
  modulosActivos: string[];
  permisos: string[];
  empresasDisponibles: { id: string; nombre: string }[];
}

interface Esperado {
  usuario: string;
  rol: string;
  empresas: string[];
  /** `null`: quien los tiene todos. */
  permisos: string[] | null;
}

const SIEMPRE_ACTIVOS = ['core', 'empresas'];

function permisosDe({ roles }: CuentaDeDemo, rol: string): string[] | null {
  const { accesoTotal, permisos } = roles.find(({ nombre }) => nombre === rol)!;
  return accesoTotal ? null : permisos;
}

function esperadosDe(cuenta: CuentaDeDemo): Esperado[] {
  const nombres = cuenta.empresas.map(({ nombre }) => nombre);
  const dueno = { usuario: cuenta.propietario.usuario, rol: 'Propietario', empresas: nombres, permisos: null };
  const empleados = cuenta.empleados.map(({ usuario, rol, empresas }) => ({
    usuario,
    rol,
    empresas: empresas.map((i) => nombres[i]!),
    permisos: permisosDe(cuenta, rol),
  }));
  return [dueno, ...empleados];
}

const iguales = (a: readonly string[], b: readonly string[]): boolean =>
  [...a].sort().join('|') === [...b].sort().join('|');

function diferenciasDe(sesion: Sesion, esperado: Esperado, modulos: string[]): string[] {
  const activos = sesion.modulosActivos.filter((modulo) => !SIEMPRE_ACTIVOS.includes(modulo));
  const revisiones: [string, boolean][] = [
    [
      'sus empresas',
      iguales(
        sesion.empresasDisponibles.map(({ nombre }) => nombre),
        esperado.empresas,
      ),
    ],
    ['su rol', iguales(sesion.roles, [esperado.rol])],
    ['los módulos activos', iguales(activos, modulos)],
    ['sus permisos', esperado.permisos === null || iguales(sesion.permisos, esperado.permisos)],
  ];
  return revisiones.filter(([, bien]) => !bien).map(([que]) => `${esperado.usuario}: no coinciden ${que}.`);
}

/** Entra con cada usuario a su primera empresa y compara lo que ve con lo diseñado. */
export async function comprobarCuenta(cuenta: CuentaDeDemo, sesiones: SesionesDeDemo): Promise<string[]> {
  const diferencias: string[] = [];
  const modulos = cuenta.modulos.filter((modulo) => !SIEMPRE_ACTIVOS.includes(modulo));
  for (const esperado of esperadosDe(cuenta)) {
    await enPaso(cuenta.nombre, `comprobar ${esperado.usuario}`, async () => {
      const cliente = await sesiones.de(esperado.usuario);
      const { empresasDisponibles } = await cliente.get<Sesion>('/api/sesion');
      const primera = empresasDisponibles.find(({ nombre }) => nombre === esperado.empresas[0]);
      if (!primera) return void diferencias.push(`${esperado.usuario}: no coinciden sus empresas.`);
      const sesion = await cliente.put<Sesion>('/api/sesion/empresa-activa', { empresaId: primera.id });
      diferencias.push(...diferenciasDe(sesion, esperado, modulos));
    });
  }
  return diferencias;
}
