import { FaltanDependenciasDelModulo, ModuloDesconocido, ModuloEnUso, ModuloEsencial } from './errores.js';
import { verificarDeclaracion } from './declaracion-de-modulos.js';
import { verificarPuestaEnMarcha } from './declaracion-de-puesta-en-marcha.js';
import type { DefinicionConfiguracion, DefinicionModulo, DefinicionPermiso } from './definicion-modulo.js';
import { esDeConsulta, permisosQueConfigura } from './permisos-de-soporte.js';
import { cumpleModulos, type RequisitoDeModulos } from './requisito-de-modulos.js';

/**
 * Catálogo de los módulos disponibles y sus reglas de activación.
 * Se crea una sola instancia al arrancar (ver `modulos/indice.ts`).
 */
export class RegistroModulos {
  private readonly modulos = new Map<string, DefinicionModulo>();

  private readonly configurables: ReadonlySet<string>;

  constructor(definiciones: readonly DefinicionModulo[]) {
    for (const definicion of definiciones) this.registrar(definicion);
    this.verificarDeclaraciones();
    this.configurables = new Set(this.listar().flatMap(permisosQueConfigura));
  }

  /** Si soporte puede escribir con ese permiso: los de consulta y los que su módulo marca como de configuración. */
  soportePuede(permiso: string): boolean {
    return esDeConsulta(permiso) || this.configurables.has(permiso);
  }

  listar(): DefinicionModulo[] {
    return [...this.modulos.values()];
  }

  obtener(clave: string): DefinicionModulo | undefined {
    return this.modulos.get(clave);
  }

  /** Une los módulos esenciales con los contratados, ignorando claves que ya no existen. */
  resolverActivos(clavesContratadas: Iterable<string>): Set<string> {
    const activos = new Set(
      this.listar()
        .filter((m) => m.esencial)
        .map((m) => m.clave),
    );
    for (const clave of clavesContratadas) {
      if (this.modulos.has(clave)) activos.add(clave);
    }
    return activos;
  }

  /**
   * Permisos que ofrecen los módulos indicados, tomados como **los activos**: quedan fuera los que piden un módulo
   * que no está entre ellos.
   */
  permisosDe(clavesModulos: Iterable<string>): DefinicionPermiso[] {
    return this.ofrecidos(clavesModulos, (modulo) => modulo.permisos);
  }

  /** De los permisos de esos módulos, los que solo puede tener el superacceso (soporte). */
  permisosDeSuperacceso(clavesModulos: Iterable<string>): DefinicionPermiso[] {
    return this.permisosDe(clavesModulos).filter((permiso) => permiso.soloSuperacceso);
  }

  /**
   * Recursos con alcance de los módulos activos que el usuario ve completos:
   * todos si tiene acceso total, o aquellos cuyo permiso "ver todos" posee.
   */
  recursosConAlcanceTotal(
    modulosActivos: Iterable<string>,
    permisos: ReadonlySet<string>,
    accesoTotal: boolean,
  ): string[] {
    const recursos: string[] = [];
    for (const clave of modulosActivos) {
      for (const recurso of this.modulos.get(clave)?.recursosConAlcance ?? []) {
        if (accesoTotal || permisos.has(recurso.permisoVerTodos)) recursos.push(recurso.clave);
      }
    }
    return recursos;
  }

  /**
   * Recursos con alcance de los módulos activos cuyo permiso de asignar posee el usuario
   * (el acceso total y el superacceso los tienen todos, porque tienen todos los permisos).
   */
  recursosParaAsignar(modulosActivos: Iterable<string>, permisos: ReadonlySet<string>): string[] {
    const recursos: string[] = [];
    for (const clave of modulosActivos) {
      for (const recurso of this.modulos.get(clave)?.recursosConAlcance ?? []) {
        if (permisos.has(recurso.permisoAsignar)) recursos.push(recurso.clave);
      }
    }
    return recursos;
  }

  /**
   * Variables que ofrecen los módulos indicados, tomados como los activos (igual que `permisosDe`). Sin claves, todas
   * las declaradas: así se sigue leyendo lo ya guardado.
   */
  configuracionesDe(clavesModulos?: Iterable<string>): DefinicionConfiguracion[] {
    if (!clavesModulos) return this.listar().flatMap((modulo) => [...(modulo.configuracion ?? [])]);
    return this.ofrecidos(clavesModulos, (modulo) => modulo.configuracion ?? []);
  }

  /** Las variables marcadas `requeridaParaOperar` de los módulos indicados (la guía de alta de soporte). */
  configuracionesRequeridasDe(clavesModulos: Iterable<string>): DefinicionConfiguracion[] {
    return this.configuracionesDe(clavesModulos).filter((variable) => variable.requeridaParaOperar);
  }

  definicionConfiguracion(clave: string): DefinicionConfiguracion | undefined {
    return this.configuracionesDe().find((c) => c.clave === clave);
  }

  /** Permiso que da derecho a ver el contenido de las entradas de auditoría de un recurso sensible, si lo es. */
  permisoDelRecursoSensible(recurso: string): string | undefined {
    for (const modulo of this.modulos.values()) {
      const sensible = modulo.recursosSensibles?.find((r) => r.recurso === recurso);
      if (sensible) return sensible.permisoParaVer;
    }
    return undefined;
  }

  /** Si las entradas del recurso sensible se ocultan por completo a quien no tiene el permiso. */
  ocultaLaExistenciaDelRecurso(recurso: string): boolean {
    for (const modulo of this.modulos.values()) {
      const sensible = modulo.recursosSensibles?.find((r) => r.recurso === recurso);
      if (sensible) return sensible.ocultarExistencia === true;
    }
    return false;
  }

  /** Si el contenido del recurso sensible pide además ver por entero lo que resume. */
  recursoExigeVerTodo(recurso: string): boolean {
    return this.listar().some((m) => m.recursosSensibles?.some((r) => r.recurso === recurso && r.exigeVerTodo));
  }

  /** Módulo al que pertenece un permiso, o `undefined` si ningún módulo lo declara. */
  moduloDelPermiso(permiso: string): string | undefined {
    return this.listar().find((m) => m.permisos.some((p) => p.clave === permiso))?.clave;
  }

  /** Definición completa de un permiso (esté o no su módulo activo), o `undefined` si no existe. */
  definicionDePermiso(clave: string): DefinicionPermiso | undefined {
    for (const modulo of this.modulos.values()) {
      const permiso = modulo.permisos.find((p) => p.clave === clave);
      if (permiso) return permiso;
    }
    return undefined;
  }

  /**
   * Comprueba que un módulo se pueda activar con los que ya están activos.
   * @throws ModuloDesconocido o FaltanDependenciasDelModulo.
   */
  validarActivacion(clave: string, activos: ReadonlySet<string>): void {
    const modulo = this.obtenerObligatorio(clave);
    const faltantes = (modulo.dependeDe ?? []).filter((d) => !activos.has(d));
    if (faltantes.length > 0) {
      const nombres = faltantes.map((d) => this.modulos.get(d)?.nombre ?? d).join(', ');
      throw new FaltanDependenciasDelModulo(`${modulo.nombre} depende de: ${nombres}. Actívelos primero.`, {
        faltantes,
      });
    }
  }

  /**
   * Comprueba que un módulo se pueda desactivar sin dejar huérfano a otro activo.
   * @throws ModuloEsencial o ModuloEnUso.
   */
  validarDesactivacion(clave: string, activos: ReadonlySet<string>): void {
    const modulo = this.obtenerObligatorio(clave);
    if (modulo.esencial) throw new ModuloEsencial(modulo.nombre);

    const dependientes = this.listar().filter((m) => activos.has(m.clave) && m.dependeDe?.includes(clave));
    if (dependientes.length > 0) {
      const nombres = dependientes.map((m) => m.nombre).join(', ');
      throw new ModuloEnUso(`No se puede desactivar ${modulo.nombre}: lo usan ${nombres}.`, {
        dependientes: dependientes.map((m) => m.clave),
      });
    }
  }

  /**
   * Pregunta a todos los módulos instalados (estén o no activos: un módulo apagado puede reactivarse y dejar el dato
   * sin su apoyo) si alguna empresa de la cuenta aún necesita el que se desactiva (por sus datos, no
   * por dependencia): `impedimentosAlDesactivar`.
   * @throws ModuloEnUso con el motivo del primer impedimento.
   */
  async validarDatosAlDesactivar(clave: string, activos: ReadonlySet<string>, cuentaId: string): Promise<void> {
    const modulo = this.obtenerObligatorio(clave);
    for (const otro of this.listar()) {
      const revisar = otro.impedimentosAlDesactivar?.[clave];
      const motivo = revisar ? await revisar(cuentaId) : null;
      if (motivo) throw new ModuloEnUso(`No se puede desactivar ${modulo.nombre}: ${motivo}`, { modulo: otro.clave });
    }
  }

  /** Lo que los módulos instalados avisan, con los datos de la cuenta, sobre apagar `clave`. */
  async avisosDeDatosAlDesactivar(clave: string, cuentaId: string): Promise<string[]> {
    const avisos: string[] = [];
    for (const modulo of this.listar()) {
      const aviso = await modulo.avisosAlDesactivar?.[clave]?.(cuentaId);
      if (aviso) avisos.push(aviso);
    }
    return avisos;
  }

  private ofrecidos<T extends RequisitoDeModulos>(
    clavesModulos: Iterable<string>,
    de: (modulo: DefinicionModulo) => readonly T[],
  ): T[] {
    const activos = new Set(clavesModulos);
    return [...activos]
      .flatMap((clave) => {
        const modulo = this.modulos.get(clave);
        return modulo ? de(modulo) : [];
      })
      .filter((declarado) => cumpleModulos(declarado, (clave) => activos.has(clave)));
  }

  private registrar(definicion: DefinicionModulo): void {
    if (this.modulos.has(definicion.clave)) {
      throw new Error(`El módulo "${definicion.clave}" está registrado dos veces.`);
    }
    this.modulos.set(definicion.clave, definicion);
  }

  private obtenerObligatorio(clave: string): DefinicionModulo {
    const modulo = this.modulos.get(clave);
    if (!modulo) throw new ModuloDesconocido(clave);
    return modulo;
  }

  private verificarDeclaraciones(): void {
    const instalados = new Set(this.modulos.keys());
    for (const modulo of this.modulos.values()) {
      verificarDeclaracion(modulo, instalados);
      verificarPuestaEnMarcha(modulo, this.modulos);
    }
  }
}
