import { describe, expect, it } from 'vitest';
import type { CambioDeAcceso } from './cambios-de-acceso.js';
import type { PersonaHoy, RolHoy } from './estado-de-accesos.js';
import { perdidasDeAutorizacion, type ConsultaDePerdidas } from './perdidas-de-autorizacion.js';

const P = 'cuentas-por-cobrar.cobros.directo';
const VER = 'cuentas-por-cobrar.cajas.ver-todas';
const directa: ConsultaDePerdidas = { empresaId: 'e1', permiso: P, verTodas: null };
const conTurno: ConsultaDePerdidas = { ...directa, verTodas: VER };

const persona = (cambios: Partial<PersonaHoy> = {}): PersonaHoy => ({
  usuarioId: 'ana',
  activa: true,
  enLaEmpresa: true,
  directos: [],
  rolIds: [],
  ...cambios,
});
const rol = (cambios: Partial<RolHoy> = {}): RolHoy => ({
  rolId: 'r1',
  accesoTotal: false,
  permisos: [],
  ...cambios,
});

/** `dia` de diciembre: dos cambios con el mismo día son de la misma transacción. */
/** `hecho` es «recurso acción» del core. */
const cambio = (dia: number, hecho: string, anterior: object = {}): CambioDeAcceso => {
  const [recurso, accion] = hecho.split(' ') as [string, string];
  return {
    recurso: `core.${recurso}`,
    accion,
    registroId: 'ana',
    anterior: { ...anterior },
    momento: `2026-12-${String(dia).padStart(2, '0')}T10:00:00.000001+00:00`,
  };
};
const delRol = (dia: number, accion: string, anterior: object): CambioDeAcceso => ({
  ...cambio(dia, `permisos-de-rol ${accion}`, anterior),
  registroId: 'r1',
});
const inactivar = (dia: number) => cambio(dia, 'usuarios inactivar');
const quitarPermiso = (dia: number, permiso = P) => cambio(dia, 'permisos-de-usuario quitar', { permiso });
const quitarRol = (dia: number, rolId?: string) => cambio(dia, 'roles-de-usuario quitar', { rolId });
const quitarEmpresa = (dia: number, empresaId = 'e1') => cambio(dia, 'empresas-de-usuario quitar', { empresaId });
const quitarCaja = (dia: number): CambioDeAcceso => ({
  ...cambio(dia, ' quitar', { usuarioId: 'ana' }),
  recurso: 'cuentas-por-cobrar.accesos-a-cajas',
  registroId: 'caja',
});

interface Foto {
  hoy?: Partial<PersonaHoy>;
  roles?: RolHoy[];
  consulta?: ConsultaDePerdidas;
}

/** Los cambios se dan del más nuevo al más viejo; devuelve «día comprobada» de la pérdida de Ana, o `null`. */
function perdida(cambios: CambioDeAcceso[], { hoy, roles = [], consulta = directa }: Foto = {}): string | null {
  const [una] = perdidasDeAutorizacion({ personas: [persona(hoy)], roles, cambios }, consulta);
  return una ? `${una.quitadaEn.getUTCDate()}${una.comprobada ? '' : ' sin comprobar'}` : null;
}

describe('intentos de burla (VU-P8)', () => {
  it('quitar el permiso y luego inactivar: la pérdida es el primer paso', () => {
    expect(perdida([inactivar(20), quitarPermiso(10)], { hoy: { activa: false } })).toBe('10');
  });

  it('inactivar y luego quitar el permiso o sacar de la empresa: la pérdida es la inactivación', () => {
    const hoy = { activa: false, enLaEmpresa: false };

    expect(perdida([quitarEmpresa(21), quitarPermiso(20), inactivar(10)], { hoy })).toBe('10');
  });

  it('quitarle el permiso al rol cuenta para quien lo tenía y no para quien no lo tenía', () => {
    const cambios = [delRol(10, 'quitar', { permiso: P })];

    expect(perdida(cambios, { hoy: { rolIds: ['r1'] }, roles: [rol()] })).toBe('10');
    expect(perdida(cambios, { hoy: { rolIds: ['r2'] }, roles: [rol(), rol({ rolId: 'r2' })] })).toBeNull();
  });

  it('cambiarle el rol por otro sin el permiso', () => {
    const cambios = [cambio(10, 'roles-de-usuario asignar', { rolId: 'r2' }), quitarRol(10, 'r1')];
    const roles = [rol({ permisos: [P] }), rol({ rolId: 'r2' })];

    expect(perdida(cambios, { hoy: { rolIds: ['r2'] }, roles })).toBe('10');
  });

  it('vaciar el rol, quitárselo y eliminarlo: se reconstruye con lo auditado', () => {
    const eliminar = { ...cambio(12, 'roles eliminar', { accesoTotal: false, permisos: [] }), registroId: 'r1' };

    expect(perdida([eliminar, quitarRol(11, 'r1'), delRol(10, 'quitar', { permiso: P })])).toBe('10');
    expect(perdida([{ ...eliminar, anterior: { accesoTotal: false, permisos: [P] } }, quitarRol(11, 'r1')])).toBe('11');
  });

  it('sacarla y volver a meterla: recuperar el acceso no borra la pérdida', () => {
    const cambios = [cambio(20, 'empresas-de-usuario asignar', { empresaId: 'e1' }), quitarEmpresa(10)];

    expect(perdida(cambios, { hoy: { directos: [P] } })).toBe('10');
  });

  it('crear a alguien con el permiso y quitárselo: hubo otra persona que podía', () => {
    const cambios = [quitarPermiso(11), cambio(10, 'permisos-de-usuario asignar', { permiso: P })];

    expect(perdida(cambios)).toBe('11');
  });

  it('quitar el permiso directo si aún lo tiene por un rol no es pérdida', () => {
    const roles = [rol({ permisos: [P] })];

    expect(perdida([quitarPermiso(10)], { hoy: { rolIds: ['r1'] }, roles })).toBeNull();
  });

  it('inactivar a quien nunca tuvo el permiso no cuenta', () => {
    expect(perdida([inactivar(10)], { hoy: { activa: false, directos: ['otro'] } })).toBeNull();
    expect(perdida([quitarPermiso(10, 'otro'), quitarEmpresa(9)], { hoy: { enLaEmpresa: false } })).toBeNull();
  });
});

describe('otros cambios', () => {
  it('quitar el acceso total a un rol', () => {
    const cambios = [delRol(10, 'quitar', { accesoTotal: true })];

    expect(perdida(cambios, { hoy: { rolIds: ['r1'] }, roles: [rol()] })).toBe('10');
  });

  it('dos cambios en la misma transacción se miran juntos', () => {
    const cambios = [quitarPermiso(10), cambio(10, 'roles-de-usuario asignar', { rolId: 'r1' })];

    expect(perdida(cambios, { hoy: { rolIds: ['r1'] }, roles: [rol({ permisos: [P] })] })).toBeNull();
  });

  it('cuenta la más reciente', () => {
    const reactivar = cambio(15, 'usuarios reactivar');

    expect(perdida([inactivar(20), reactivar, inactivar(10)], { hoy: { activa: false, directos: [P] } })).toBe('20');
  });

  it('salir de otra empresa no es salir de esta', () => {
    expect(perdida([quitarEmpresa(10, 'e2')], { hoy: { directos: [P] } })).toBeNull();
  });

  it('perder una caja o verlas todas cuenta en una caja con turno, solo si podía autorizar', () => {
    const conPermiso = { directos: [P] };

    expect(perdida([quitarCaja(10)], { hoy: conPermiso, consulta: conTurno })).toBe('10');
    expect(perdida([quitarPermiso(11, VER)], { hoy: conPermiso, consulta: conTurno })).toBe('11');
    expect(perdida([quitarCaja(10)], { hoy: conPermiso })).toBeNull();
    expect(perdida([quitarCaja(10), quitarPermiso(9, VER)], { consulta: conTurno })).toBeNull();
  });
});

describe('cuando la auditoría no permite saberlo', () => {
  it.each([
    ['un permiso sin decir cuál', cambio(10, 'permisos-de-usuario quitar')],
    ['un rol sin decir cuál', quitarRol(10)],
    ['un rol que no existe ni consta eliminado', quitarRol(10, 'r9')],
  ])('%s: bloquea sin comprobar', (_caso, unCambio) => {
    expect(perdida([unCambio])).toBe('10 sin comprobar');
  });

  it('una empresa sin decir cuál', () => {
    const hoy = { enLaEmpresa: false, directos: [P] };

    expect(perdida([cambio(10, 'empresas-de-usuario quitar')], { hoy })).toBe('10 sin comprobar');
  });

  it('dice que se le dio y hoy no lo tiene: se le quitó sin rastro', () => {
    expect(perdida([cambio(10, 'permisos-de-usuario asignar', { permiso: P })])).toBe('10 sin comprobar');
  });

  it('la duda no cuenta si con ninguna respuesta podía autorizar', () => {
    expect(perdida([cambio(10, 'permisos-de-usuario quitar')], { hoy: { activa: false } })).toBeNull();
    expect(perdida([quitarRol(10)], { hoy: { directos: [P] } })).toBeNull();
  });
});
