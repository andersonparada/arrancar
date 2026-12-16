import { PRESUPUESTO_DE_LA_SOLICITUD_MS } from '../../../base-datos/tiempos-de-espera.js';
import type { ContextoEmpresa } from '../../../compartido/aplicacion/contexto-empresa.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import type { DefinicionPasoDePuestaEnMarcha } from '../../../modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import type { AvanceDePuestaEnMarcha, AvanceDeUnPaso } from '../avance-de-puesta-en-marcha.js';
import type { CatalogoDePasos } from '../puertos/catalogo-de-pasos.js';
import type { RegistroDeFallosDeLaGuia } from '../puertos/registro-de-fallos-de-la-guia.js';

/** Quién pide el avance: la empresa activa y lo que la sesión ya resolvió (módulos activos y permisos efectivos). */
export interface SolicitudDeAvance {
  empresa: ContextoEmpresa;
  modulosActivos: ReadonlySet<string>;
  permisos: ReadonlySet<string>;
}

interface Dependencias {
  catalogo: CatalogoDePasos;
  unidadDeTrabajo: UnidadDeTrabajo;
  registro: RegistroDeFallosDeLaGuia;
  /** Reloj monótono en milisegundos; las pruebas lo adelantan para agotar el presupuesto. */
  ahoraEnMs?: () => number;
}

/**
 * Dice, de cada paso de la guía «Primeros pasos» que el usuario puede ver, si está hecho. Solo calcula los pasos de
 * módulos activos cuyos permisos tiene **todos** el usuario; el resto ni se calcula ni se devuelve. Los pasos corren en
 * serie y en una transacción de solo lectura, cada uno en su punto de guardado: si uno falla (o no alcanza el
 * presupuesto de tiempo), da `null` y los demás siguen.
 */
export class ConsultarAvanceDePuestaEnMarcha {
  private readonly ahoraEnMs: () => number;

  constructor(private readonly dependencias: Dependencias) {
    this.ahoraEnMs = dependencias.ahoraEnMs ?? (() => performance.now());
  }

  async ejecutar(solicitud: SolicitudDeAvance): Promise<AvanceDePuestaEnMarcha> {
    const pasos = this.dependencias.catalogo
      .deLosModulos(solicitud.modulosActivos)
      .filter((paso) => paso.permisos.every((permiso) => solicitud.permisos.has(permiso)));
    if (pasos.length === 0) return { pasos: [] };
    return this.dependencias.unidadDeTrabajo.consultar(solicitud.empresa, async () => ({
      pasos: await this.calcularEnSerie(pasos, solicitud.empresa),
    }));
  }

  private async calcularEnSerie(
    pasos: readonly DefinicionPasoDePuestaEnMarcha[],
    empresa: ContextoEmpresa,
  ): Promise<AvanceDeUnPaso[]> {
    const limite = this.ahoraEnMs() + PRESUPUESTO_DE_LA_SOLICITUD_MS;
    const avance: AvanceDeUnPaso[] = [];
    for (const paso of pasos) {
      const sinTiempo = this.ahoraEnMs() >= limite;
      avance.push({ clave: paso.clave, hecho: sinTiempo ? null : await this.calcular(paso, empresa) });
    }
    return avance;
  }

  private async calcular(paso: DefinicionPasoDePuestaEnMarcha, empresa: ContextoEmpresa): Promise<boolean | null> {
    try {
      return await this.dependencias.unidadDeTrabajo.aislar(() => paso.hecho(empresa));
    } catch (error) {
      this.dependencias.registro.fallo({ paso: paso.clave, empresaId: empresa.empresaId, error });
      return null;
    }
  }
}
