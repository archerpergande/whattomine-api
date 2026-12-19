import 'reflect-metadata';
import { Type } from 'class-transformer';
import { Allow, IsInt, IsObject, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { Body, Delete, Get, HttpCode, JsonController, OnUndefined, Param, Post } from 'routing-controllers';
import type { HttpResponse } from '@whattomine/domain';
import { createStub, type StubMatch } from '@whattomine/stubs';
import type { StubService } from '../../services/stubService';

class ResponseInput implements HttpResponse {
  @IsInt()
  @Min(200)
  @Max(599)
  status!: number;

  @IsOptional()
  @IsObject()
  headers?: HttpResponse['headers'];

  @Allow()
  body?: unknown;
}

class RegisterStubBody {
  @IsString()
  method!: string;

  @IsString()
  path!: string;

  @IsOptional()
  @IsObject()
  match?: StubMatch;

  @IsObject()
  @ValidateNested()
  @Type(() => ResponseInput)
  response!: ResponseInput;

  @IsOptional()
  @IsInt()
  @Min(1)
  count?: number;

}

@JsonController()
export class StubController {
  constructor(private readonly stubService: StubService) {}

  @Get('/')
  listStubs() {
    return this.stubService.list();
  }

  @Post('/')
  @HttpCode(201)
  registerStub(
    @Body({ type: RegisterStubBody, required: true }) input: RegisterStubBody,
  ) {
    const stub = createStub(input.method, input.path, { response: input.response }, input.match);
    return { id: this.stubService.register(stub, input.count) };
  }

  @Get('/:id')
  @OnUndefined(404)
  getStub(@Param('id') id: string) {
    const stub = this.stubService.get(id);
    if (!stub) return undefined;
    return { id, method: stub.method, path: stub.path, match: stub.match, response: stub.respond.response };
  }

  @Delete('/:id')
  @OnUndefined(404)
  removeStub(@Param('id') id: string) {
    if (!this.stubService.remove(id)) return undefined;
    return { id };
  }

  @Post('/clear')
  @OnUndefined(204)
  clearStubs() {
    this.stubService.clear();
  }
}
