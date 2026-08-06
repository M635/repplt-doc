import { Controller, Get } from '@nestjs/common';

@Controller('meta')
export class MetaController {
  /** 返回当前部署版本，供前端在头像下拉展示并链接到仓库 */
  @Get('version')
  getVersion(): { version: string } {
    return { version: process.env.APP_VERSION || '1.0.1' };
  }
}
