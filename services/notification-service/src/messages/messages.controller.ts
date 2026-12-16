import { ArgumentsHost, Catch, Controller, ExceptionFilter, Get, HttpException, NotFoundException, Param, Post, Query, Req, Res, UseFilters, UseGuards } from "@nestjs/common";

type Outbound = {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void; end(body: Buffer): void };
};

import { CustomerGuard, CustomerRequest } from "../auth/customer.guard";
import { NotificationsGateway } from "../realtime/notifications.gateway";
import { MessageService, OpenRequest } from "./message.service";
import { StatusChange } from "./message.store";

type Incoming = OpenRequest & { body?: unknown };

@Catch(HttpException)
class MessageErrorFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Outbound>();
    const raw = exception.getResponse();
    const picked = typeof raw === "string" ? raw : (raw as { message?: string | string[] }).message;
    const message = Array.isArray(picked) ? picked.join(" ") : picked;
    response.status(exception.getStatus()).json({ error: message ?? "The request failed." });
  }
}

@Controller("api/v1/messages")
@UseGuards(CustomerGuard)
@UseFilters(MessageErrorFilter)
export class MessagesController {
  constructor(
    private readonly messages: MessageService,
    private readonly realtime: NotificationsGateway,
  ) {}

  @Get("conversations")
  async list(@Req() request: CustomerRequest, @Query("q") query?: string) {
    const actorId = request.customerId ?? "";
    const items = await this.messages.list(actorId, query);
    return {
      viewerId: actorId,
      unread: items.reduce((sum, item) => sum + item.unread, 0),
      items,
    };
  }

  @Get("conversations/:id")
  async read(@Req() request: CustomerRequest, @Param("id") id: string) {
    const actorId = request.customerId ?? "";
    const found = await this.messages.read(actorId, id);
    if (!found) {
      throw new NotFoundException("That conversation was not found.");
    }
    this.publishStatus(found.changed);
    return { viewerId: actorId, conversation: found.conversation, messages: found.messages };
  }

  @Post("conversations")
  async open(@Req() request: CustomerRequest & { body?: Incoming }) {
    const actorId = request.customerId ?? "";
    const saved = await this.messages.open({ ...request.body, actorId });
    await this.announce(saved.conversation.customerId, saved.conversation.sellerId, saved.conversation, saved.message);
    return { viewerId: actorId, conversation: saved.conversation, message: saved.message };
  }

  @Post("conversations/:id")
  async reply(@Req() request: CustomerRequest & { body?: Incoming }, @Param("id") id: string) {
    const actorId = request.customerId ?? "";
    const saved = await this.messages.reply(actorId, id, request.body?.body, request.body?.image);
    if (!saved) {
      throw new NotFoundException("That conversation was not found.");
    }
    await this.announce(saved.conversation.customerId, saved.conversation.sellerId, saved.conversation, saved.message);
    return { viewerId: actorId, conversation: saved.conversation, message: saved.message };
  }

  @Get("images/:id")
  async image(@Req() request: CustomerRequest, @Param("id") id: string, @Res() response: Outbound) {
    const image = await this.messages.image(request.customerId ?? "", id);
    if (!image) {
      response.status(404).json({ error: "That image was not found." });
      return;
    }
    response.setHeader("Content-Type", image.contentType);
    response.setHeader("Cache-Control", "private, max-age=3600");
    response.status(200).end(image.bytes);
  }

  private async announce(
    customerId: string,
    sellerId: string,
    conversation: { id: string; customerId: string; sellerId: string; orderId: string | null; productId: string | null; productName: string | null },
    message: { id: string; senderId: string; body: string; imageId: string | null; status: string; createdAt: string },
  ): Promise<void> {
    const recipientId = message.senderId === customerId ? sellerId : customerId;
    let status = message.status;
    let delivered: StatusChange[] = [];
    if (status === "SENT" && await this.realtime.online(recipientId)) {
      delivered = await this.messages.deliverPending(recipientId);
      const mine = delivered.find((item) => item.messageId === message.id);
      if (mine) {
        status = mine.status;
      }
    }
    this.realtime.emitMessage({
      conversationId: conversation.id,
      customerId: conversation.customerId,
      sellerId: conversation.sellerId,
      orderId: conversation.orderId,
      productId: conversation.productId,
      productName: conversation.productName,
      ...message,
      status,
    });
    this.publishStatus(delivered.filter((item) => item.messageId !== message.id));
  }

  private publishStatus(changes: StatusChange[]): void {
    for (const change of changes) {
      this.realtime.emitStatus(change);
    }
  }
}
