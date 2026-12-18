import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('firma_eventos')
@Index('IX_firma_eventos_boleta_fecha', ['boletaId', 'fecha'])
export class FirmaEvento {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', name: 'boleta_id' })
  boletaId: number;

  @Column({ type: 'int', name: 'trabajador_id' })
  trabajadorId: number;

  @Column({ type: 'varchar', length: 30 })
  evento: string;

  @Column({ type: 'varchar', length: 10, name: 'tipo_enlace' })
  tipoEnlace: string;

  @Column({ type: 'nvarchar', length: 50, nullable: true })
  ip: string | null;

  @Column({ type: 'nvarchar', length: 300, nullable: true, name: 'user_agent' })
  userAgent: string | null;

  @CreateDateColumn({ type: 'datetime2' })
  fecha: Date;
}
