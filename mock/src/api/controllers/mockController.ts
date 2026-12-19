import 'reflect-metadata';
import { Get, JsonController } from 'routing-controllers';

@JsonController()
export class MockController {
  @Get('/health')
  getHealth() {
    return { status: 'ok' };
  }
}
