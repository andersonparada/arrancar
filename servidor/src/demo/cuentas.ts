import type { ClienteDeDemo, SesionesDeDemo } from './cliente.js';
import type { CuentaDeDemo, EmpresaDeDemo } from './cuentas-datos.js';
import { enPaso } from './paso.js';

export interface AltaDeCuentas {
  soporte: ClienteDeDemo;
  sesiones: SesionesDeDemo;
  contrasena: string;
}

interface Creado {
  id: string;
}

interface Alta {
  empresa: Creado;
}

function formulario({ nombre, nit, direccion, fiscal }: EmpresaDeDemo): object {
  const seccion = { ...fiscal, agenteDeRetencionIva: 'ninguno', vigenteDesde: null };
  return { nombre, nit, direccion, activa: true, secciones: { 'libro-de-compras': seccion } };
}

/** La que pone otra persona (soporte o el propietario): es temporal y hay que cambiarla al entrar (SOP-1c). */
const contrasenaInicialDe = (contrasena: string): string => `${contrasena}-inicial`;

function darDeAlta(cuenta: CuentaDeDemo, { soporte, contrasena }: AltaDeCuentas): Promise<Alta> {
  const [{ nombre, nit }] = cuenta.empresas;
  return soporte.post<Alta>('/api/plataforma/cuentas', {
    nombreCuenta: cuenta.nombre,
    empresa: { nombre, nit },
    propietario: { ...cuenta.propietario, contrasena: contrasenaInicialDe(contrasena) },
    modulos: cuenta.modulos,
    propietarioEsElDueno: true,
    motivoDeDueno: 'Cuenta de demostración.',
  });
}

/** Completa la primera empresa, crea las demás y les pone la razón social. Devuelve sus identificadores. */
async function crearEmpresas(cuenta: CuentaDeDemo, dueno: ClienteDeDemo, primera: string): Promise<string[]> {
  const ids: string[] = [];
  for (const [i, empresa] of cuenta.empresas.entries()) {
    const id =
      i === 0
        ? (await dueno.put<Creado>(`/api/empresas/${primera}`, formulario(empresa))).id
        : (await dueno.post<Creado>('/api/empresas', formulario(empresa))).id;
    await dueno.put(`/api/empresas/${id}/datos-fiscales`, { razonSocial: empresa.nombre });
    ids.push(id);
  }
  return ids;
}

async function crearUsuarios(
  cuenta: CuentaDeDemo,
  dueno: ClienteDeDemo,
  { empresas, contrasena, sesiones }: { empresas: string[]; contrasena: string; sesiones: SesionesDeDemo },
): Promise<void> {
  const roles = new Map<string, string>();
  for (const rol of cuenta.roles) {
    const nuevo = { ...rol, accesoTotal: rol.accesoTotal ?? false };
    roles.set(rol.nombre, (await dueno.post<Creado>('/api/roles', nuevo)).id);
  }
  for (const { usuario, nombres, apellidos, rol, empresas: suyas } of cuenta.empleados) {
    const empresaIds = suyas.map((i) => empresas[i]!);
    const rolIds = [roles.get(rol)!];
    const datos = { usuario, nombres, apellidos, contrasena: contrasenaInicialDe(contrasena), empresaIds, rolIds };
    await dueno.post('/api/usuarios', datos);
    await sesiones.cambiarLaInicial(usuario, contrasenaInicialDe(contrasena));
  }
}

/** Soporte da de alta la cuenta y, desde ahí, todo lo hace su propietario, como lo haría en la pantalla. */
export async function cargarCuenta(cuenta: CuentaDeDemo, alta: AltaDeCuentas): Promise<void> {
  const { empresa } = await enPaso(cuenta.nombre, 'alta de la cuenta', () => darDeAlta(cuenta, alta));
  const dueno = await enPaso(cuenta.nombre, 'contraseña del propietario', () =>
    alta.sesiones.estrenar(cuenta.propietario.usuario, contrasenaInicialDe(alta.contrasena)),
  );
  // Con una sola empresa, pedir la sesión la deja activa.
  await enPaso(cuenta.nombre, 'sesión del propietario', () => dueno.get('/api/sesion'));
  const empresas = await enPaso(cuenta.nombre, 'empresas', () => crearEmpresas(cuenta, dueno, empresa.id));
  await enPaso(cuenta.nombre, 'roles y usuarios', () =>
    crearUsuarios(cuenta, dueno, { empresas, contrasena: alta.contrasena, sesiones: alta.sesiones }),
  );
}
