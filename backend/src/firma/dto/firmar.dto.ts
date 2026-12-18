import { Equals, IsString } from 'class-validator';

export class FirmarDto {
  @IsString()
  firma: string;

  @Equals(true)
  aceptaTerminos: boolean;
}
