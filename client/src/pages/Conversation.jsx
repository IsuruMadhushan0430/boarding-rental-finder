import { useParams } from "react-router-dom";
import ChatWindow from "../components/chat/ChatWindow";

const Conversation = () => {
  const { inquiryId } = useParams();

  return (
    <main className="min-h-[calc(100vh-7rem)] bg-slate-50 px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <ChatWindow inquiryId={inquiryId} />
      </div>
    </main>
  );
};

export default Conversation;
