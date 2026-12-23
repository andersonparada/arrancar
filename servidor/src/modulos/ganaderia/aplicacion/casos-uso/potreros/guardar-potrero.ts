import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { validarPotrero } from '../../../dominio/potrero.js';
import type { PotreroDto, SolicitudDePotrero } from '../../dto/potrero.dto.js';
import { conCarga, type DependenciasDePotreros } from './dependencias-de-potreros.js';

interface CambioDePotrero {
  parcelaId: string;
  solicitud: SolicitudDePotrero;
}

/** Edita los datos ganaderos de una parcela; la primera vez crea su fila de potrero. */
export class GuardarPotrero {
  constructor(private readonly dependencias: DependenciasDePotreros) {}

  /**
   * @throws RecursoNoEncontrado si la parcela no existe o es de una finca que el usuario no ve.
   * @throws PotreroInvalido si un dato no cumple sus reglas.
   */
  ejecutar(operador: Operador, { parcelaId, solicitud }: CambioDePotrero): Promise<PotreroDto> {
    const { unidadDeTrabajo, repositorio, consultas, configuracion, parcelas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const datos = validarPotrero(solicitud);
      const parcela = await parcelas.potreroEnFecha(operador, parcelaId, await reloj.hoy(operador));
      await repositorio.guardar({ parcelaId, localidadId: parcela.localidadId, datos });
      const fila = await consultas.obtener(parcelaId);
      const grupos = (await consultas.gruposActuales(parcelaId)).get(parcelaId) ?? [];
      return conCarga(fila, grupos, {
        kgPorUnidadAnimal: await configuracion.kgPorUnidadAnimal(operador),
        dePastoreo: await consultas.parcelasDePastoreo(await reloj.hoy(operador)),
      });
    });
  }
}
