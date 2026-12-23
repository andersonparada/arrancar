import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ControlDeExistencias } from '../../puertos/control-de-existencias.js';
import type { ExistenciasDelMostradorDto } from '../../dto/existencias-del-mostrador.dto.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  cajas: RepositorioDeCajas;
  control: ControlDeExistencias;
  controles: ConfiguracionDeControles;
  inventarios: LecturasDeInventarios;
  reloj: Reloj;
}

type Descarga = Pick<ExistenciasDelMostradorDto, 'problema' | 'bodega' | 'articulos'>;

const NADA: Descarga = { problema: null, bodega: null, articulos: [] };

export class ObtenerExistenciasDelMostrador extends CasoDeUsoConFuncion<string, ExistenciasDelMostradorDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * Lo que el mostrador necesita saber de la existencia de una caja. Es un aviso para quien vende: la venta lo vuelve
   * a revisar.
   * @throws RecursoNoEncontrado si la caja no existe o el operador no la ve.
   */
  protected async correr(operador: Operador, cajaId: string): Promise<ExistenciasDelMostradorDto> {
    const { cajas, control, controles } = this.dependencias;
    const caja = await cajas.buscar(Identificador.desde<'Caja'>(cajaId));
    if (!caja) throw new RecursoNoEncontrado('La caja');
    const controlaExistencias = await control.activo(operador.cuentaId);
    const { sinExistencia, loteVencido } = await controles.de(operador);
    const descarga = controlaExistencias ? await this.descargaDe(caja.instantanea().bodegaId) : NADA;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const diasDeAviso = await this.dependencias.inventarios.diasDeAvisoDeVencimiento(operador);
    return { cajaId, controlaExistencias, sinExistencia, loteVencido, hoy, diasDeAviso, ...descarga };
  }

  private async descargaDe(bodegaId: string | null): Promise<Descarga> {
    if (!bodegaId) return { ...NADA, problema: 'caja_sin_bodega' };
    const bodega = await this.dependencias.inventarios.bodega(bodegaId);
    if (!bodega) return { ...NADA, problema: 'usuario_sin_bodega_de_la_caja' };
    return { problema: null, bodega, articulos: await this.dependencias.inventarios.existenciasParaVender(bodegaId) };
  }
}
