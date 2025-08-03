'use client';

export default function Header() {
  return (
    <header className="mb-6">
      <h1 className="text-2xl md:text-3xl font-bold mb-2">
        <span className="mr-2">Japanese Pronunciation</span>
      </h1>
      
      <div className="p-4 rounded-md">
        <div className="flex items-start space-x-3">
          <div>
            <h2 className="font-medium text-lg text-white mb-1">Instructions</h2>
            <ol className="list-decimal list-inside text-sm text-gray-200 space-y-1 ml-1">
              <li>Enter script in Japanese</li>
              <li>Record audio</li>
              <li>Click Submit</li>
              <li>Review your pronunciation feedback</li>
              <li>Download your audio if needed for submission</li>
            </ol>
          </div>
        </div>
      </div>
    </header>
  );
}
