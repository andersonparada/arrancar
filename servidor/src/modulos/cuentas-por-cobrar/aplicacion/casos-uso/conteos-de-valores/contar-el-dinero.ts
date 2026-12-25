import { createHash } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ConteoConClaveReutilizada } from '../../../dominio/conteos/errores-de-conteos.js';
import { RECURSO_DE_CONTEOS, type DependenciasDeConteos } from '../../apoyo/conteos/dependencias-de-conteos.js';
import { conteoCiegoDto, type ConteoCiegoDto } from '../../dto/conteo-de-valores.dto.js';
import type { HuellaDeConteo } from '../../puertos/puertos-de-conteos.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface PeticionDeConteo {
  /** El efectivo contado, con dos decimales. */
  efectivo: string;
  contadoPor?: string | undefined;
  claveDeIdempotencia?: string | undefined;
}

interface Contenido {
  contadoCentavos: number;
  contadoPor: string | null;
}

function huellaDe(clave: string | undefined, contenido: Contenido): HuellaDeConteo {
  if (!clave) return { claveDeIdempotencia: null, hashDelContenido: null };
  const hashDelContenido = createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
  return { claveDeIdempotencia: clave, hashDelContenido };
}

/**
 * Cuenta a ciegas el efectivo guardado (CXC-DG-C): guarda lo contado junto a lo que debía haber, que pone el servidor, y
 * responde lo mismo cuadre o no. No se edita: si salió mal, se cuenta de nuevo. Con el candado del dinero puesto.
 */
export class ContarElDinero extends CasoDeUsoConFuncion<PeticionDeConteo, ConteoCiegoDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeConteos) {
    super(dependencias.guardia);
  }

  /** @throws ConteoConClaveReutilizada */
  protected async correr(operador: Operador, pedido: PeticionDeConteo): Promise<ConteoCiegoDto> {
    const contenido: Contenido = {
      contadoCentavos: aCentavos(pedido.efectivo),
      contadoPor: pedido.contadoPor?.trim() || null,
    };
    const huella = huellaDe(pedido.claveDeIdempotencia, contenido);
    const previo = await this.previo(huella);
    return this.leer(previo ?? (await this.guardar(operador, { ...contenido, ...huella })));
  }

  private async previo({ claveDeIdempotencia, hashDelContenido }: HuellaDeConteo): Promise<string | null> {
    if (claveDeIdempotencia === null) return null;
    const previo = await this.dependencias.conteos.porClave(claveDeIdempotencia);
    if (!previo) return null;
    if (previo.hashDelContenido !== hashDelContenido) throw new ConteoConClaveReutilizada();
    return previo.id;
  }

  private async guardar(operador: Operador, conteo: Contenido & HuellaDeConteo): Promise<string> {
    const { conteos, reloj, dinero, auditoria } = this.dependencias;
    const id = crypto.randomUUID();
    const fecha = await reloj.hoy(operador);
    const { efectivoCentavos: esperadoCentavos } = await dinero.saldosAl(fecha);
    await conteos.agregar({ id, fecha, esperadoCentavos, ...conteo });
    const anterior = {
      ...{ id, fecha, contadoPor: conteo.contadoPor, efectivoContado: deCentavos(conteo.contadoCentavos) },
      efectivoEsperado: deCentavos(esperadoCentavos),
    };
    await auditoria.registrar({ recurso: RECURSO_DE_CONTEOS, registroId: id, accion: 'crear', anterior });
    return id;
  }

  private async leer(id: string): Promise<ConteoCiegoDto> {
    const fila = await this.dependencias.conteos.buscar(id);
    if (!fila) throw new RecursoNoEncontrado('El conteo');
    return conteoCiegoDto(fila.conteo);
  }
}
