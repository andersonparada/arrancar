import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ConstanciaDeEntrega } from '../../../dominio/pagos/datos-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { RepositorioDeEntregas } from '../../puertos/puertos-de-entregas.js';

interface EntregaEnElActo {
  operador: Operador;
  creado: DescuentoDto;
  montoCentavos: number;
  constancia: ConstanciaDeEntrega | null;
  /** La fecha real, cuando se registra después (corrección); si falta, ahora. */
  entregadoEn?: Date;
}

/** Sin Bancos el efectivo se entrega al pagar: la entrega nace ya marcada, con su constancia (§37.20). */
export async function registrarEntregaEnElActo(entregas: RepositorioDeEntregas, datos: EntregaEnElActo): Promise<void> {
  const { operador, creado, montoCentavos, constancia, entregadoEn = new Date() } = datos;
  if (constancia === null) return;
  const { localidadId, grupoDePagoId } = creado;
  await entregas.agregar(
    {
      id: Identificador.nuevo().valor,
      descuentoId: creado.id,
      forma: 'efectivo_sin_banco',
      retiroId: null,
      montoCentavos,
      entregadoEn,
      entregadoPor: operador.usuarioId,
      constancia,
      vigente: true,
      asignadaPor: operador.usuarioId,
    },
    { empresaId: operador.empresaId, localidadId, grupoDePagoId },
  );
}
